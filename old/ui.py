import pandas as pd
import yfinance_cache as yfc
from pypfopt import HRPOpt
from tqdm import tqdm
import numpy as np
import streamlit as st


class Portfolio:
    def __init__(self, storage_path: str = "portfolio.csv"):
        self.storage_path = storage_path
        self.portfolio = self._empty_portfolio()
        self.prices = None
        self.optimal_weights = None

    # ---------- Persistence ----------

    def load(self):
        """Load portfolio from storage or start empty."""
        try:
            self.portfolio = pd.read_csv(self.storage_path, index_col=0)
        except FileNotFoundError:
            self.portfolio = self._empty_portfolio()

    def save(self):
        """Persist portfolio to storage."""
        self.portfolio.to_csv(self.storage_path)

    @staticmethod
    def _empty_portfolio():
        df = pd.DataFrame(columns=["ticker", "amount"])
        df.set_index("ticker", inplace=True)
        return df

    # ---------- Optimization ----------

    def optimize(self):
        """Compute optimal weights using HRP."""
        if self.prices is None:
            raise ValueError("Price data is missing. Fetch prices before optimizing.")

        hrp = HRPOpt(self.prices)
        hrp.optimize()

        weights = hrp.clean_weights()
        self.optimal_weights = (
            pd.DataFrame.from_dict(weights, orient="index", columns=["weight"])
            .rename_axis("ticker")
            .reset_index()
            .set_index("ticker")
        )

    # ---------- Allocation ----------

    def allocation_plan(self, new_investment: float) -> pd.DataFrame:
        """Return a buy/sell plan given new capital."""
        if self.optimal_weights is None:
            raise ValueError("No optimal weights calculated. Run optimize() first.")

        total_capital = new_investment + self.portfolio["amount"].sum()

        # Align current amounts with weights
        self.optimal_weights["current"] = (
            self.portfolio["amount"].reindex(self.optimal_weights.index).fillna(0)
        )
        self.optimal_weights["target"] = (
            self.optimal_weights["weight"] * total_capital
        ).round(2)
        self.optimal_weights["change"] = (
            self.optimal_weights["target"] - self.optimal_weights["current"]
        ).round(2)

        # Separate buys and sells
        sells = self.optimal_weights[self.optimal_weights["change"] < 0]["change"].sum()
        freed_cash = abs(sells)
        capital_to_allocate = new_investment + freed_cash

        buys = self.optimal_weights[self.optimal_weights["change"] > 0]["change"]
        if not buys.empty:
            self.optimal_weights["allocation"] = (
                buys / buys.sum() * capital_to_allocate
            ).round(2)
        else:
            self.optimal_weights["allocation"] = 0

        # Keep sells negative
        self.optimal_weights.loc[self.optimal_weights["change"] < 0, "allocation"] = (
            self.optimal_weights["change"]
        )

        return self.optimal_weights

    # ---------- Data Fetching ----------

    def fetch_prices(self, period: str = "3y", interval: str = "1d"):
        """Fetch and align price history for all portfolio tickers."""
        if self.portfolio.empty:
            raise ValueError("Portfolio is empty. Add tickers before fetching prices.")

        series = []
        for ticker in tqdm(self.portfolio.index, desc="Fetching data", leave=False):
            try:
                df = yfc.Ticker(ticker).history(period=period, interval=interval)
                series.append(df["Close"].rename(ticker))
            except Exception as e:
                raise RuntimeError(f"Error fetching data for {ticker}: {e}")

        if not series:
            raise RuntimeError("No data could be fetched for any tickers.")

        self.prices = pd.concat(series, axis=1)
        return self.prices


# ---------- Streamlit UI ----------

if __name__ == "__main__":
    st.title("Portfolio Optimization")

    portfolio = Portfolio()
    portfolio.load()

    config = {
        "ticker": st.column_config.TextColumn("Yahoo Finance Ticker", required=True),
        "amount": st.column_config.NumberColumn("Amount", required=True, format="%.2f"),
    }

    # Edit portfolio
    portfolio.portfolio = st.data_editor(
        portfolio.portfolio,
        column_config=config,
        use_container_width=True,
        num_rows="dynamic",
    )
    portfolio.save()

    st.header("Portfolio Optimization")
    amount = st.number_input("Amount to invest", min_value=0.0)

    if st.button("Optimize Portfolio"):
        try:
            portfolio.fetch_prices()
            portfolio.optimize()
            plan = portfolio.allocation_plan(amount)
            st.dataframe(plan)
        except Exception as e:
            st.error(str(e))
