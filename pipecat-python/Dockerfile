FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 app && mkdir /app && chown app /app
WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

USER app
COPY bot.py elevenlabs_voice.py ./
CMD ["python", "bot.py", "--transport", "webrtc"]
