# -*- coding: utf-8 -*-
"""InsightX — model evaluation harness.
Rigorous holdout/CV evaluation of the 6 predictive models on the 3 demo
datasets. Run inside the worker container (has sklearn, lifetimes, vader).
"""
import glob, json, warnings, numpy as np, pandas as pd
warnings.filterwarnings("ignore")

DATASETS = {}
for name, suf in [("USA","demo_usa_brand.csv"),("Egypt","demo_egypt_brand.csv"),("Saudi","demo_saudi_brand.csv")]:
    g = glob.glob(f"/app/uploads/*{suf}")
    if g: DATASETS[name] = g[0]

def load(path):
    df = pd.read_csv(path)
    df.columns = [c.strip().lstrip("﻿") for c in df.columns]
    df["order_date"] = pd.to_datetime(df["order_date"], errors="coerce")
    df = df.dropna(subset=["order_date","customer_id","order_id"])
    rev = "net_amount" if "net_amount" in df.columns else "total_amount"
    df[rev] = pd.to_numeric(df[rev], errors="coerce").fillna(0.0)
    return df, rev

def orders_of(df, rev):
    return (df.groupby(["customer_id","order_id"])
              .agg(order_date=("order_date","min"), rev=(rev,"sum")).reset_index())

# ---------------- 1. Churn (Logistic Regression) ----------------
def eval_churn(df, rev, window=90):
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import train_test_split, cross_val_score
    from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                                 f1_score, roc_auc_score, confusion_matrix)
    o = orders_of(df, rev)
    snap = o["order_date"].max(); cutoff = snap - pd.Timedelta(days=window)
    hist, fut = o[o["order_date"]<=cutoff], o[o["order_date"]>cutoff]
    if hist["customer_id"].nunique() < 50: return {"error":"too few customers"}
    g = hist.groupby("customer_id")
    f = pd.DataFrame({
        "recency":(cutoff - g["order_date"].max()).dt.days,
        "frequency":g["order_id"].nunique(),
        "monetary":g["rev"].sum(),
        "tenure":(cutoff - g["order_date"].min()).dt.days})
    f["avg_gap"] = f["tenure"]/f["frequency"].clip(lower=1)
    f["churn"] = (~f.index.isin(set(fut["customer_id"]))).astype(int)
    X = f[["recency","frequency","monetary","tenure","avg_gap"]].fillna(0).values
    y = f["churn"].values
    if len(np.unique(y)) < 2: return {"error":"single class"}
    Xtr,Xte,ytr,yte = train_test_split(X,y,test_size=0.2,random_state=42,stratify=y)
    m = LogisticRegression(class_weight="balanced", max_iter=1000).fit(Xtr,ytr)
    ptr, pte = m.predict(Xtr), m.predict(Xte); proba = m.predict_proba(Xte)[:,1]
    cv = cross_val_score(LogisticRegression(class_weight="balanced",max_iter=1000),
                         X,y,cv=5,scoring="roc_auc")
    tr_acc, te_acc = accuracy_score(ytr,ptr), accuracy_score(yte,pte)
    return {"n":int(len(y)),"churn_rate":round(float(y.mean()),3),
            "train_acc":round(tr_acc,3),"test_acc":round(te_acc,3),
            "precision":round(precision_score(yte,pte,zero_division=0),3),
            "recall":round(recall_score(yte,pte,zero_division=0),3),
            "f1":round(f1_score(yte,pte,zero_division=0),3),
            "roc_auc":round(roc_auc_score(yte,proba),3),
            "cv_auc":f"{cv.mean():.3f}±{cv.std():.3f}",
            "overfit_gap":round(tr_acc-te_acc,3),
            "confusion":confusion_matrix(yte,pte).tolist()}

# ---------------- 2. CLV (BG/NBD + Gamma-Gamma) ----------------
def eval_clv(df, rev, holdout=90):
    from lifetimes import BetaGeoFitter, GammaGammaFitter
    from lifetimes.utils import calibration_and_holdout_data
    o = orders_of(df, rev)
    obs_end = o["order_date"].max(); cal_end = obs_end - pd.Timedelta(days=holdout)
    cal = calibration_and_holdout_data(o,"customer_id","order_date",
            calibration_period_end=cal_end, observation_period_end=obs_end,
            freq="D", monetary_value_col="rev")
    if len(cal) < 50: return {"error":"too few customers"}
    bgf = BetaGeoFitter(penalizer_coef=0.01)
    bgf.fit(cal["frequency_cal"],cal["recency_cal"],cal["T_cal"])
    pred = np.asarray(bgf.predict(holdout, cal["frequency_cal"],cal["recency_cal"],cal["T_cal"]), float)
    act = cal["frequency_holdout"].values.astype(float)
    fin = np.isfinite(pred); pred, act = pred[fin], act[fin]   # drop BG/NBD edge-case infs
    mae = float(np.mean(np.abs(pred-act))); rmse = float(np.sqrt(np.mean((pred-act)**2)))
    base_mae = float(np.mean(np.abs(act.mean()-act)))
    gg_mape = None
    try:
        ret = cal[cal["frequency_cal"]>0]
        ggf = GammaGammaFitter(penalizer_coef=0.01)
        ggf.fit(ret["frequency_cal"], ret["monetary_value_cal"])
        pm = ggf.conditional_expected_average_profit(ret["frequency_cal"], ret["monetary_value_cal"])
        am = ret["monetary_value_holdout"].replace(0, np.nan)
        mask = am.notna()
        if mask.sum() > 10:
            gg_mape = float(np.mean(np.abs((pm[mask]-am[mask])/am[mask]))*100)
    except Exception as e:
        gg_mape = None
    return {"n":int(len(cal)),"holdout_days":holdout,
            "freq_mae":round(mae,3),"freq_rmse":round(rmse,3),
            "baseline_mae":round(base_mae,3),
            "improvement_vs_baseline_pct":round((base_mae-mae)/base_mae*100,1) if base_mae else None,
            "gg_monetary_mape_pct":round(gg_mape,1) if gg_mape else None}

# ---------------- 3. Segmentation (K-Means) ----------------
def eval_segmentation(df, rev):
    from sklearn.preprocessing import StandardScaler
    from sklearn.cluster import KMeans
    from sklearn.metrics import silhouette_score, davies_bouldin_score, calinski_harabasz_score
    o = orders_of(df, rev); snap = o["order_date"].max(); g = o.groupby("customer_id")
    rfm = pd.DataFrame({"recency":(snap-g["order_date"].max()).dt.days,
                        "frequency":g["order_id"].nunique(),"monetary":g["rev"].sum()})
    Xs = StandardScaler().fit_transform(np.log1p(rfm.values))
    sweep = {}
    for k in range(2,9):
        km = KMeans(n_clusters=k,n_init=10,random_state=42).fit(Xs)
        sweep[k] = {"inertia":round(float(km.inertia_),1),
                    "silhouette":round(float(silhouette_score(Xs,km.labels_,
                                  sample_size=min(5000,len(Xs)),random_state=42)),4)}
    km4 = KMeans(n_clusters=4,n_init=10,random_state=42).fit(Xs)
    return {"n":int(len(rfm)),
            "silhouette":round(float(silhouette_score(Xs,km4.labels_)),4),
            "davies_bouldin":round(float(davies_bouldin_score(Xs,km4.labels_)),4),
            "calinski_harabasz":round(float(calinski_harabasz_score(Xs,km4.labels_)),1),
            "inertia_k4":round(float(km4.inertia_),1),
            "silhouette_by_k":{k:v["silhouette"] for k,v in sweep.items()}}

# ---------------- 4. Forecast (Holt-Winters add. + seasonal-naive) ----------------
def _hw(y, m=7, h=30, a=0.3, b=0.05, g=0.4):
    y = np.asarray(y,float); n=len(y)
    level=y[:m].mean(); trend=(y[m:2*m].mean()-y[:m].mean())/m if n>=2*m else 0.0
    season=list(y[:m]-level)
    for i in range(m,n):
        s=season[i%m]; pl=level
        level=a*(y[i]-s)+(1-a)*(level+trend)
        trend=b*(level-pl)+(1-b)*trend
        season[i%m]=g*(y[i]-level)+(1-g)*s
    return np.array([max(level+k*trend+season[(n+k-1)%m],0) for k in range(1,h+1)])

def eval_forecast(df, rev, h=30):
    daily = df.groupby(df["order_date"].dt.date)[rev].sum()
    daily.index = pd.to_datetime(daily.index)
    daily = daily.asfreq("D", fill_value=0.0)
    y = daily.values.astype(float)
    if len(y) < h+30: return {"error":"series too short"}
    train, test = y[:-h], y[-h:]
    fc = _hw(train, h=h)
    naive = np.array([train[-((h-i-1)%7)-1] for i in range(h)])  # seasonal (t-7) naive
    def met(a,f):
        mae=float(np.mean(np.abs(a-f))); rmse=float(np.sqrt(np.mean((a-f)**2)))
        wape=float(np.sum(np.abs(a-f))/max(np.sum(np.abs(a)),1e-9)*100)
        return mae,rmse,wape
    mae,rmse,wape = met(test,fc); nmae,nrmse,nwape = met(test,naive)
    return {"n_days":int(len(y)),"holdout_days":h,
            "model":"Holt-Winters (additive, weekly)",
            "mae":round(mae,1),"rmse":round(rmse,1),"wape_pct":round(wape,1),
            "naive_wape_pct":round(nwape,1),
            "improvement_vs_naive_pct":round((nwape-wape)/nwape*100,1) if nwape else None}

# ---------------- 5. Anomaly (rolling Z-score) — synthetic injection ----------------
def eval_anomaly(df, rev, n_inject=12, mult=3.5, window=30, z=3.0):
    daily = df.groupby(df["order_date"].dt.date)[rev].sum()
    daily.index = pd.to_datetime(daily.index); daily = daily.asfreq("D", fill_value=0.0)
    s = daily.values.astype(float); n = len(s)
    if n < window+20: return {"error":"series too short"}
    rng = np.random.default_rng(42)
    idx = rng.choice(np.arange(window, n), size=min(n_inject, n-window), replace=False)
    s2 = s.copy(); base_mu, base_sd = s.mean(), s.std()
    for i in idx: s2[i] = (s2[i]*mult) if s2[i] > base_mu else base_mu + 4*base_sd
    def detect(arr):
        ser = pd.Series(arr)
        rm = ser.rolling(window, min_periods=10).mean().shift(1)
        rs = ser.rolling(window, min_periods=10).std().shift(1)
        zc = (ser - rm) / rs.replace(0, np.nan)
        return (zc.abs() >= z).fillna(False).values
    flags = detect(s2); inj = set(int(i) for i in idx)
    caught = sum(1 for i in idx if flags[i]); recall = caught/len(idx)
    fp = sum(1 for i in range(n) if flags[i] and i not in inj)
    fpr = fp/max(n-len(idx),1)
    return {"n_days":int(n),"injected":int(len(idx)),
            "recall":round(recall,3),"false_positive_rate":round(fpr,3),
            "precision":round(caught/max(caught+fp,1),3)}

# ---------------- 6. Sentiment (VADER) — labeled validation set ----------------
def eval_sentiment():
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
    from sklearn.metrics import f1_score
    samples=[("The product arrived quickly and works perfectly, very happy!","pos"),
             ("Excellent quality, exactly as described.","pos"),
             ("Great value for money, would definitely buy again.","pos"),
             ("Love it, it exceeded my expectations.","pos"),
             ("Fast shipping and wonderful customer service.","pos"),
             ("Absolutely fantastic, highly recommend!","pos"),
             ("Beautiful design and very comfortable to use.","pos"),
             ("Terrible quality, it broke after one day.","neg"),
             ("Very disappointed, not as described at all.","neg"),
             ("Awful experience, I would not recommend this.","neg"),
             ("The item arrived damaged and very late.","neg"),
             ("Complete waste of money, totally useless.","neg"),
             ("Poor build quality and overpriced.","neg"),
             ("Hated it, returning immediately.","neg"),
             ("It's okay, nothing special.","neu"),
             ("Average product, it does the job.","neu"),
             ("The delivery was on time.","neu"),
             ("Standard packaging, as expected.","neu"),
             ("It works as described.","neu"),
             ("Received the order today.","neu"),
             ("The size is medium.","neu")]
    an = SentimentIntensityAnalyzer()
    def lab(t):
        c = an.polarity_scores(t)["compound"]
        return "pos" if c>=0.05 else ("neg" if c<=-0.05 else "neu")
    pred=[lab(t) for t,_ in samples]; true=[l for _,l in samples]
    acc=sum(p==t for p,t in zip(pred,true))/len(true)
    return {"n_samples":len(samples),"accuracy":round(acc,3),
            "macro_f1":round(float(f1_score(true,pred,average="macro",labels=["pos","neg","neu"])),3)}

# ---------------- run ----------------
results = {"per_dataset":{}, "sentiment":{}}
for name, path in DATASETS.items():
    df, rev = load(path)
    d = {}
    for key, fn in [("churn",eval_churn),("clv",eval_clv),("segmentation",eval_segmentation),
                    ("forecast",eval_forecast),("anomaly",eval_anomaly)]:
        try: d[key] = fn(df, rev)
        except Exception as e: d[key] = {"error":str(e)[:120]}
    results["per_dataset"][name] = d
    print(f"\n========== {name} ==========")
    for k,v in d.items(): print(f"  {k}: {v}")
try:
    results["sentiment"] = eval_sentiment()
    print("\n========== Sentiment (VADER, labeled set) =========="); print(" ", results["sentiment"])
except Exception as e:
    results["sentiment"] = {"error":str(e)[:120]}

json.dump(results, open("/app/_eval/results.json","w"), indent=2)
print("\nSAVED /app/_eval/results.json")
