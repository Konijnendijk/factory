FROM docker.io/hadolint/hadolint:v2.15.1@sha256:32dac94127fd60b7b7e3fbfc65e1383b9b5e25c9bfd7b8536de7a539fe68a12d

WORKDIR /workspace
COPY apps/bridge/Dockerfile apps/bridge/Dockerfile
COPY apps/worker/Dockerfile apps/worker/Dockerfile

CMD ["hadolint", "--failure-threshold", "warning", "apps/bridge/Dockerfile", "apps/worker/Dockerfile"]
