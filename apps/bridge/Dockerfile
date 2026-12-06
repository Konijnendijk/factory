FROM ghcr.io/astral-sh/uv:0.13.12@sha256:9a080616fc96583cc7014041433121eec66b0e00d255a25b4d9ba81397716fbb AS uv
FROM python:3.15.2-slim-bookworm@sha256:498829c717b1e59fc42f0e7865eafe4e04ca0f70a3769d4ae70ba218df54507c AS python-base

# Dagger targets this stage for locked Python checks. Keep it tool-only.
FROM python-base AS python-tools
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_PYTHON_DOWNLOADS=never

FROM python-tools AS build
ENV UV_PROJECT_ENVIRONMENT=/opt/bridge
WORKDIR /workspace
COPY .python-version .uv-version pyproject.toml uv.lock ./
COPY apps/ ./apps/
RUN uv sync --locked --package factory-bridge --no-default-groups --no-editable

FROM python-base AS runtime
COPY --from=build /opt/bridge /opt/bridge
USER 65532:65532
EXPOSE 8080/tcp
CMD ["/opt/bridge/bin/python", "-m", "factory_bridge"]
