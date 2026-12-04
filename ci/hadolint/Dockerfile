FROM docker.io/hadolint/hadolint:v2.14.0@sha256:27086352fd5e1907ea2b934eb1023f217c5ae087992eb59fde121dce9c9ff21e

WORKDIR /workspace
COPY apps/bridge/Dockerfile apps/bridge/Dockerfile
COPY apps/worker/Dockerfile apps/worker/Dockerfile

CMD ["hadolint", "--failure-threshold", "warning", "apps/bridge/Dockerfile", "apps/worker/Dockerfile"]
