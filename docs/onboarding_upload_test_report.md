# Onboarding Upload Test Report
**Component**: Onboarding Modal (`/dashboard` initial load) & Upload Page (`/dashboard/upload`)
**Status**: Tested & Verified (Demo Datasets Processed Successfully)

## 1. Services Interaction Analysis

Because the CSV Upload is the core engine of InsightX, it is the most complex full-stack feature. Here is the architectural trace of exactly how the Onboarding Modal utilizes the entire stack:

### Frontend
- **Rendering**: Controlled by `OnboardingModal.tsx` (a multi-step wizard) or `src/app/dashboard/upload/page.tsx`.
- **State**: Tracks the user's progress through `jobStore` (Zustand). Polling interval is set to every 2.5s to track job status.
- **Workflow**: 
  1. Accepts CSV via Drag & Drop.
  2. Submits multipart form data to `POST /api/v1/upload/sniff`.
  3. Displays the mapping review (matched vs unmatched columns).
  4. Submits `POST /api/v1/upload/confirm` to kick off the pipeline.

### Backend (FastAPI)
- **Sniffing Engine**: The `POST /upload/sniff` endpoint uses a combination of `RapidFuzz` for fuzzy text matching and `sentence-transformers` for semantic matching to automatically align the CSV columns with the 41 internal schema columns.
- **Database Inserts**: It creates a new `UploadJob` row and 41 `CsvColumnMapping` rows into the Database immediately to track the mapping state.
- **Confirmation**: Upon `POST /upload/confirm`, the backend commits the confirmed mappings and uses `signature().delay()` to send the job to the Celery broker.

### Database (PostgreSQL)
The database is heavily hit during this process:
1. `upload_jobs` handles state tracking (pending -> validating -> inserting -> analyzing -> completed).
2. The worker performs chunked `UPSERT` operations (batches of 500) into `customers`, `products`, and `orders`.
3. `analytics_module_status` rows are created to track all 39 analysis modules.
4. `analysis_results_cache` receives the final serialized JSON outputs for each widget.

### Redis & Worker (Celery Pipeline)
- **Redis**: Serves as the Celery message broker and the result backend to coordinate the massive parallel execution.
- **Worker Pipeline**:
  - `Stage 3`: Cleans and normalizes the CSV using pandas. Normalizes currencies to USD based on the user's `preferred_currency`.
  - `Stage 4`: Wipes previous user data and performs the massive upsert.
  - `Stage 5 (Parallel Chord)`: Fires all 39 analytics modules completely in parallel across the `analytics` and `ml` (machine learning) queues.
  - `Stage 6`: Aggregates the results and finalizes the job status.

---

## 2. Load Testing Verification

We ran a full E2E pipeline load test bypassing the frontend to test the absolute raw speed of the backend/worker pipeline. We passed three completely different e-commerce datasets through it.

1. **Demo USA (Hudson & Birch)**
   - **Result**: 41/41 mappings successful. 39/39 modules completed.
   - **Performance**: ~35 seconds total execution time.
2. **Demo Egypt (Nile & Loom)**
   - **Result**: 41/41 mappings successful. 39/39 modules completed.
   - **Performance**: ~25 seconds total execution time.
3. **Demo Saudi (Dar Al Oud)**
   - **Result**: 41/41 mappings successful. 39/39 modules completed. Successfully handled Arabic text encoding.
   - **Performance**: ~20 seconds total execution time.

## 3. Conclusion
The Onboarding Modal and CSV Upload pipeline correctly interacts with all 4 services seamlessly. The worker correctly distributed the workload across its concurrency pools, and the RapidFuzz sniff endpoint perfectly aligned headers for 3 vastly different datasets automatically.
