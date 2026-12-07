#!/usr/bin/env bash
# Runs a test command and turns its failure output into a GitHub annotation,
# so the reason is visible without opening the full job log.
set +e
"$@" 2>&1 | tee /tmp/pdffit-test-output.log
status=${PIPESTATUS[0]}
if [ "$status" -ne 0 ]; then
  message=$(tail -n 25 /tmp/pdffit-test-output.log | tr '\n' ' ' | tr -s ' ' | sed 's/%/%25/g' | cut -c1-6000)
  echo "::error title=Test failed::Command: $* — ${message}"
fi
exit "$status"
