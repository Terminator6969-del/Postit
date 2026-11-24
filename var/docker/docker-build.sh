#!/bin/bash

set -o xtrace

docker rmi localhost/postitza || true
docker build --target dist -t localhost/postitza -f Dockerfile.dev .
docker build --target devcontainer -t localhost/postitza-devcontainer -f Dockerfile.dev .
