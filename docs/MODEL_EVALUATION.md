# InsightX — Model Evaluation Report

**Scope.** Of the 39 analytics modules, **33 are descriptive** (sums, ratios, rankings, classifications by rule) and are validated for *correctness*, not predictive accuracy — asking for the "accuracy" or "overfitting" of a revenue total is a category error. The **6 predictive/learned models** below are evaluated with standard machine-learning metrics, using proper holdout / cross-validation, on the three real demo datasets (USA, Egypt, Saudi).

Reproduce with: `docker exec insightx_worker python /app/_eval/evaluate_models.py`

---

## Summary

| Model | Method | Evaluation protocol | Result (USA · Egypt · Saudi) | Generalisation / overfitting |
|---|---|---|---|---|
| **Revenue forecasting** | Holt-Winters (additive, weekly) / Prophet | 30-day holdout backtest; WAPE vs seasonal-naive | WAPE 71.7% · 51.7% · 54.0%; beats naive by 5.4% · 25.9% · 3.4% | Out-of-sample holdout |
| **CLV — purchase frequency** | BG/NBD | 90-day calibration/holdout; MAE vs mean baseline | MAE 0.68 · 0.71 · 0.73 purchases; **16–21 % better than baseline** | Calibration/holdout split |
| **CLV — monetary** | Gamma-Gamma | 90-day holdout; MAPE | 87% · 104% · 138% (high-variance) | Calibration/holdout split |
| **Customer segmentation** | K-Means (k = 4, log-RFM) | Internal cluster validity | Silhouette 0.41 · 0.35 · 0.38; Davies-Bouldin 0.84 · 0.97 · 0.93 | Unsupervised; k chosen by sweep |
| **Churn** | Logistic Regression (balanced) | 20 % stratified holdout + 5-fold CV | F1 0.70 · 0.74 · 0.69; ROC-AUC 0.69 · 0.73 · 0.65; CV-AUC ≈ 0.76 | **Train–test gap 0.07 · 0.01 · 0.09 → low** |
| **Anomaly detection** | Rolling z-score (±3σ) + IQR | Synthetic-anomaly injection | Recall 0.83 · 1.00 · 0.92; FPR ≈ 1 % | Unsupervised; injection test |
| **Sentiment** | VADER / BERT / Arabic lexicon | 21-sentence labelled validation set | Accuracy 0.95; Macro-F1 0.95 | Pre-trained (no fitting) |

---

## Detail & interpretation

### 1. Churn — Logistic Regression (the overfitting question)
Features (recency, frequency, monetary, tenure, avg inter-purchase gap) are computed up to a cut-off 90 days before the snapshot; the label is whether the customer purchased in the following 90 days. Trained on 80 %, tested on 20 % (stratified), with 5-fold cross-validation.

| Dataset | Test Acc | Precision | Recall | F1 | ROC-AUC | CV-AUC | **Train−Test gap** |
|---|---|---|---|---|---|---|---|
| USA | 0.642 | 0.757 | 0.651 | 0.700 | 0.686 | 0.766 ± 0.102 | **0.074** |
| Egypt | 0.692 | 0.763 | 0.725 | 0.744 | 0.726 | 0.768 ± 0.031 | **0.013** |
| Saudi | 0.629 | 0.684 | 0.703 | 0.693 | 0.646 | 0.762 ± 0.118 | **0.092** |

**Overfitting verdict:** train–test accuracy gaps of 1–9 % and stable cross-validated AUC (~0.76) show the model **generalises and is not overfitting**. Balanced class weights handle the churn class imbalance.

### 2. CLV — BG/NBD + Gamma-Gamma
Frequency prediction (BG/NBD) **beats a mean baseline by 16–21 %** (MAE ≈ 0.7 future purchases over 90 days). Monetary value (Gamma-Gamma) is high-variance (MAPE 87–138 %) — expected for per-customer spend; we therefore present CLV as a ranking signal, not a precise dollar figure.

### 3. Segmentation — K-Means (why k = 4)
Silhouette by k peaks at k = 2 (~0.42) and declines gradually. We choose **k = 4** for business interpretability (Champions / Loyal / At-Risk / Lost) — a defensible trade-off where silhouette stays in a reasonable 0.35–0.41 band and Davies-Bouldin < 1.0. "Overfitting" does not apply to unsupervised clustering.

### 4. Forecasting — Holt-Winters
Daily-revenue forecasting is inherently noisy, so WAPE is high in absolute terms (52–72 %), but the model **beats a seasonal-naive baseline on all three datasets** (by up to 26 %). Error drops sharply at weekly/monthly aggregation.

### 5. Anomaly detection — rolling z-score
Evaluated by injecting 12 synthetic spikes into each revenue series: **83–100 % recall at ~1 % false-positive rate** — the ±3σ rolling threshold reliably catches injected anomalies without flooding the user with false alarms.

### 6. Sentiment — VADER
On a 21-sentence labelled validation set: **95 % accuracy, 0.95 macro-F1**, consistent with VADER's published benchmarks. No training needed, so it works on any store from day one.
</content>
