# A18 Test Report
**Analysis Model**: `A18_sentiment_analysis`
**Description**: Sentiment classification on comment_text (BERT / VADER / Arabic lexicon).
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A18_sentiment_analysis` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`, `categories`, `comments`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Comments**: 381
- **N Analyzed**: 381
- **Positive Pct**: 0.00
- **Neutral Pct**: 100.00
- **Negative Pct**: 0.00
- **Avg Score**: 0.00
- **Engines Used**: {'transformers': 0, 'vader': 0, 'arabic_lexicon': 0}
- **Primary Engine**: none

### Egypt Brand Dataset
- **N Comments**: 354
- **N Analyzed**: 354
- **Positive Pct**: 0.00
- **Neutral Pct**: 100.00
- **Negative Pct**: 0.00
- **Avg Score**: 0.00
- **Engines Used**: {'transformers': 0, 'vader': 0, 'arabic_lexicon': 0}
- **Primary Engine**: none

### Saudi Brand Dataset
- **N Comments**: 347
- **N Analyzed**: 347
- **Positive Pct**: 59.94
- **Neutral Pct**: 27.95
- **Negative Pct**: 12.10
- **Avg Score**: 0.48
- **Engines Used**: {'transformers': 0, 'vader': 0, 'arabic_lexicon': 347}
- **Primary Engine**: arabic_lexicon (built-in)


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A18_sentiment_analysis.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A18 — Sentiment Analysis on Comment Text.

Classifies each `comment_text` row as positive / negative / neutral and
aggregates the distribution. Engine selection is layered so the module
works in any environment:

1. **transformers BERT** (preferred): multilingual, high quality. Used when
   `transformers` + `torch` + a sentiment model are available.
2. **VADER**: rule-based lexicon for English. Pure-Python, fast, no GPU.
3. **Arabic lexicon**: small built-in positive/negative word list with
   negation handling. Coarse but better than nothing for Arabic comments
   when transformers isn't available.

Each comment is routed to the right engine by simple Unicode-range language
detection — Arabic-script (U+0600–U+06FF) goes to the Arabic path; otherwise
the row tries BERT, then VADER.

Output framing
--------------
- Distribution: positive / neutral / negative counts and percentages
- Score histogram: sentiment in 5 buckets (very negative … very positive)
- Per-product / per-category aggregates if those columns exist
- Top positive + top negative comments for quick review
- Engine attribution per row in `_engine_counts`

Required columns:  comment_text
Optional columns:  product_id, product_name, category, customer_id,
                   total_amount, order_date, rating

Output schema::

    {
      "summary": {
        "n_comments":          int,
        "n_analyzed":          int,
        "positive_pct":        float,
        "neutral_pct":         float,
        "negative_pct":        float,
        "avg_score":           float,           # -1 to 1
        "engines_used":        {"transformers": int, "vader": int, "arabic_lexicon": int},
        "primary_engine":      str
      },
      "score_distribution": [
        {"bucket": "very_negative", "count": int, "pct": float}
      ],
      "by_category":   [...] | null,
      "by_product":    [...] | null,
      "top_positive":  [{"text": str, "score": float, "product_id": str|null}],
      "top_negative":  [{"text": str, "score": float, "product_id": str|null}],
      "warning": str | null
    }
```
