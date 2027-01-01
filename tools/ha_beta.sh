#!/bin/sh
# Home 3D in a newer Home Assistant than the Python test kit knows: a real start, or the tests. Needs Docker.
#   sh tools/ha_beta.sh start beta          install it in an empty Home Assistant and see it load
#   sh tools/ha_beta.sh tests beta [1/2]    the Python tests inside that version (one of two halves)
# The second word is a tag of ghcr.io/home-assistant/home-assistant: beta, dev, stable, 2027.1.0b0.
set -e
export MSYS_NO_PATHCONV=1
what=$1 tag=$2 part=${3:-1/1}
here=${HOME3D_FOLDER:-$(cd "$(dirname "$0")/.." && pwd)}
image=ghcr.io/home-assistant/home-assistant:$tag
if [ "$what" = start ]; then
  # shellcheck disable=SC2086
  exec docker run --rm ${HOME3D_DOCKER:-} --entrypoint python3 -v "$here:/src:ro" "$image" -u /src/tools/ha_beta_start.py /src ${HOME3D_START:-}
fi
exec docker run --rm --entrypoint sh -e PART="$part" -v "$here:/src:ro" "$image" -c '
mkdir /w; cd /src; tar cf - --exclude=node_modules --exclude=.git . | tar xf - -C /w; cd /w
# the test kit pins an older Home Assistant, so it comes without what it asks for
pip install -q --no-deps --root-user-action ignore pytest-homeassistant-custom-component pytest==9.0.3 pytest-asyncio==1.4.0 pytest-aiohttp==1.1.1 pytest-cov==7.1.0 pytest-freezer==0.4.9 pytest-socket==0.8.1 pytest-timeout==2.4.0 pytest-unordered==0.8.0 pytest-picked==0.5.1 pytest-xdist==3.8.0 pytest-github-actions-annotate-failures==0.4.2 execnet "habluetooth==7.1.2" iniconfig pluggy freezegun coverage requests-mock respx syrupy paho-mqtt Pygments
python -c "import homeassistant.const as c; print(\"Home Assistant\", c.__version__)"
cat > /run.py <<END
import contextlib, sys
import homeassistant.components.logger as logger
# the test kit clears this; newer versions no longer have it
if not hasattr(logger, "_clear_logger_overwrites"):
    logger._clear_logger_overwrites = lambda *a, **k: contextlib.nullcontext()
import pytest
sys.exit(pytest.main(["-q", "-p", "no:cacheprovider", *sys.argv[1:]]))
END
n=${PART%/*} of=${PART#*/}; ls tests/test_*.py | awk "NR % $of == $n % $of" > /all
cpus=$(nproc); [ "$cpus" -gt 8 ] && cpus=8
i=0; while [ $i -lt $cpus ]; do awk "NR % $cpus == $i" /all > /p$i; if [ -s /p$i ]; then (python /run.py $(cat /p$i) > /o$i 2>&1 || touch /failed) & fi; i=$((i+1)); done; wait
tail -qn1 /o*; if [ -e /failed ]; then grep -hE "^(FAILED|ERROR |E   )" /o* | cut -c1-250 | head -60; exit 1; fi'
