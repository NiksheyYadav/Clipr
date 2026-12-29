# DevOps: formats-codecs-2-4
CI: `.github/workflows/tests.yml` (pytest + build + twine check + entry point, ubuntu/windows x py3.9/3.12/3.13).
Release: manual `Publish to PyPI` workflow (secret PYPI_API_TOKEN) or local `twine upload`. Rollback: yank the release on pypi.org and publish a fixed one.
