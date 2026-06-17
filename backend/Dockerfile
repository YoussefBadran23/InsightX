# ── Backend Dockerfile ──────────────────────────────────────────────────────
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies (needed for psycopg2)
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies first (layer cache).
COPY requirements.txt .
# Install CPU-only torch from the PyTorch CPU index BEFORE the rest, so
# sentence-transformers reuses it instead of pulling the multi-GB CUDA/GPU build
# from PyPI (default Linux wheel). Shrinks the image ~6 GB → faster, cheaper
# droplet deploys. The +cpu wheel satisfies sentence-transformers' torch>=1.11.
RUN pip install --no-cache-dir torch==2.2.2 --index-url https://download.pytorch.org/whl/cpu
RUN pip install --no-cache-dir -r requirements.txt

# Copy application source
COPY . .

# Expose API port
EXPOSE 8000

# Default: start uvicorn with hot-reload (overridden by docker-compose)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
