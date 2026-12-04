FROM ghcr.io/astral-sh/uv:0.13.12@sha256:9a080616fc96583cc7014041433121eec66b0e00d255a25b4d9ba81397716fbb AS uv
FROM python:3.15.2-slim-bookworm@sha256:498829c717b1e59fc42f0e7865eafe4e04ca0f70a3769d4ae70ba218df54507c AS python-base

FROM python-base AS build
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/opt/worker
WORKDIR /workspace
COPY .python-version .uv-version pyproject.toml uv.lock ./
COPY apps/ ./apps/
RUN uv sync --locked --package factory-worker --no-default-groups --no-editable

FROM python-base AS runtime
COPY --from=build /opt/worker /opt/worker
USER 65532:65532
CMD ["/opt/worker/bin/python", "-m", "factory_worker"]
