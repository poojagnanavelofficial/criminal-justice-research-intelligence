# Justice Research Desk

A static criminal justice research desk for comparing reported prison occupancy and undertrial share across India's 36 states and union territories at year-end 2022 and 2024. The opening analysis focuses on Tamil Nadu, using the jail type breakdown to explain what the statewide occupancy rate hides.

Serve with `python -m http.server 8000 --directory public`. The app provides original source citations, calculations, downloadable CSV extracts, and a brief assembled from selected findings. Brief notes stay in local storage.

## Data reproducibility

The 2022 JSON transcribes the capacity and undertrial annexures linked in the app. The 2024 data comes from the revised NCRB *Prison Statistics India 2024*, released 15 September 2026, Tables 1.2, 1.3 and 2.1. See the source register for links to exact PDF pages. Run `python build_data.py /path/to/PSI-2024Ason15092026.pdf` with Poppler's pdftotext available. The builder reconciles aggregate capacity, population and undertrial counts with the published national totals, checks the Tamil Nadu jail-type reconciliation and emits the published data assets. Data are snapshots and are unsuitable for measuring waiting times or inferring the causes of detention.
