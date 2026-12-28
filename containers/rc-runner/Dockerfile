FROM debian:bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl python3 tar \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --create-home --uid 10001 rcconsole

COPY install-rc.sh /usr/local/bin/install-rc.sh
COPY server.py /opt/rc-runner/server.py

RUN chmod 0755 /usr/local/bin/install-rc.sh \
  && /usr/local/bin/install-rc.sh /usr/local/bin/rc \
  && mkdir -p /tmp/rc-sessions \
  && chown -R rcconsole:rcconsole /tmp/rc-sessions /opt/rc-runner

USER rcconsole
ENV RC_BIN=/usr/local/bin/rc \
    RC_RUNNER_HOST=0.0.0.0 \
    RC_RUNNER_PORT=8080 \
    RC_SESSION_ROOT=/tmp/rc-sessions
EXPOSE 8080

CMD ["python3", "/opt/rc-runner/server.py"]
