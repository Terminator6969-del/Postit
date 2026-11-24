#!/usr/bin/env bash

docker kill postitza || true
docker rm postitza || true
docker create --name postitza -p 3000:3000 -p 4200:4200 localhost/postitza
