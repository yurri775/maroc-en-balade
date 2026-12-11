FROM postgis/postgis:17-3.7

RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-contrib-17 \
    && rm -rf /var/lib/apt/lists/*
