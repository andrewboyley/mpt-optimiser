# MPT-Optimizer AI Instructions

## Project Architecture

This is a **Modern Portfolio Theory (MPT) optimizer** transitioning from Jupyter notebook prototypes to a production Streamlit web application. The project implements portfolio optimization using hierarchical risk parity (HRP) algorithms.

### Core Components

- **`app.py`** - Main Streamlit application entry point with UI dialogs and forms
- **`old/`** - Legacy prototype code with working optimization algorithms (reference only)

### Key Patterns

**Model Design**: The `Portfolio` and `Position` classes follow strict validation patterns:
- All monetary values must be non-negative
- Ticker symbols are auto-uppercased and validated for uniqueness
- `datetime` tracking built into state changes
- Properties like `total_value` return `None` when data is incomplete

**Streamlit Integration**: Uses `@st.dialog` decorators for modal forms. The current `app.py` has incomplete form handling - positions are created but not persisted to the portfolio instance.

**Data Flow**: 
1. UI collects ticker/shares via Streamlit forms
2. Models validate and store positions
3. (Missing) Price fetching and optimization integration
4. (Missing) Results display and portfolio management

## Development Context

**Migration Status**: The project is mid-refactor from notebook-based development (`old/mpt.ipynb`) to structured web app. Legacy code in `old/ui.py` contains working optimization logic using:
- `yfinance_cache` for price data
- `pypfopt.HRPOpt` for portfolio optimization  
- pandas DataFrames for data manipulation

**Missing Integration**: The new Streamlit app (`app.py`) doesn't yet integrate with:
- Price fetching functionality from legacy code
- Portfolio optimization algorithms
- Data persistence beyond in-memory models

## Key Dependencies

From legacy code analysis:
- **streamlit** - Web UI framework
- **yfinance_cache** - Cached Yahoo Finance data (performance optimization)
- **pypfopt** - Portfolio optimization library (HRP algorithms)
- **pandas** - Data manipulation for price histories
- **tqdm** - Progress bars for data fetching

## Development Workflow

**Running the app**: `streamlit run app.py`

**Data Sources**: Historical price data comes from Yahoo Finance via `yfinance_cache`. The `old/request_cache.sqlite` file caches API responses to avoid rate limits during development.

**Testing**: No formal test framework detected. Validation logic is embedded in model constructors.

## AI Agent Guidance

When working on this codebase:

1. **Preserve model validation** - The `Portfolio` and `Position` classes have careful validation logic that should be maintained
2. **Reference legacy patterns** - Look at `old/ui.py` and `old/mpt.ipynb` for working optimization implementations
3. **Complete the integration** - The main gap is connecting the new models to price fetching and optimization algorithms
4. **Follow Streamlit patterns** - Use `@st.dialog`, form submissions, and session state appropriately
5. **Handle async data** - Price fetching and optimization can be slow; consider progress indicators and caching

The project structure suggests a clean separation between data models, business logic, and UI - continue this pattern when adding features.