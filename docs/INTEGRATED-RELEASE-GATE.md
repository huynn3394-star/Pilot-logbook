# Integrated release gate

Home and Weather are combined on the integrated preview branch; no changes to production until verification. The integrated V3 unit build, scan, and UI preview passed. The ATPL run failed at the old-cache assertion after its asynchronous wait predicate had returned early. The next run explicitly awaits the browser boolean before checking cache contents. This is a test synchronization correction, not evidence of a production ATPL fix. All existing bank, scoring, images, progress, backup, cache, and logbook assertions remain required. A persistent storage failure must not be reset or replaced with empty user data.

## Required for release
- Unit/build, Firebase rules, admin, core, shared, scan, ATPL, and UI preview jobs pass on the same exact commit.
- Confirm deployment status and app health on the production commit. Do not infer success from Git push alone.
- WMM is an optional lookup, disabled without NOAA_GEOMAG_KEY; live NOAA response has not been verified. Manual sourced variation and true runway bearings remain available. No calculated wind estimate is approved performance data.
- Browser CI is not physical iOS certification. Retain a known-good rollback reference.
