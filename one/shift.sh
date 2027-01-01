#!/bin/bash
# one shift: film, then back up
cd "$(dirname "$0")"; bash film.sh $(seq 0 145); bash save.sh 2>&1 | tail -1
