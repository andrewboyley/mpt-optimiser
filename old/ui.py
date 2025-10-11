import pandas as pd
import yfinance_cache as yfc
from pypfopt import HRPOpt
import numpy as np
import streamlit as st
from scipy.optimize import minimize_scalar
from typing import Tuple


class Portfolio:
    def __init__(self, storage_path: str = "portfolio.csv"):
        self.storage_path = storage_path
        self.portfolio = self._empty_portfolio()
        self.prices = None
        self.optimal_weights = None
        self.effective_fee_rate = (0.0025 + 0.000795 + 0.0000031) * 1.15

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

    # ---------- Fee Calculations ----------

    def calculate_fees(self, V: float) -> float:
        """Calculate total fees for a trade value V (buy or sell, symmetric)."""
        V = abs(V)
        B = max(round(0.0025 * V, 2), 0.01)
        S = max(round(0.000795 * V, 2), 0.01)
        I = max(round(0.0000031 * V, 2), 0.01)
        return (B + S + I) * 1.15

    def cash_needed_for_buy(self, V: float) -> float:
        """Total cash needed to buy net value V."""
        if V <= 0:
            return 0
        return V + self.calculate_fees(V)

    def cash_received_from_sell(self, V: float) -> float:
        """Net cash received from selling value V."""
        if V <= 0:
            return 0
        return V - self.calculate_fees(V)

    # ---------- Optimization ----------

    def optimize(self):
        """Compute optimal weights using HRP."""
        if self.prices is None:
            raise ValueError("Price data is missing. Fetch prices before optimizing.")

        # Compute returns from prices
        returns = self.prices.pct_change().dropna()
        if returns.empty:
            raise ValueError("Insufficient data to compute returns.")

        # Preprocess returns to approximate fees (subtract daily equivalent of annual fee impact)
        daily_fee_adjustment = self.effective_fee_rate / 252  # Assuming 252 trading days
        returns -= daily_fee_adjustment

        hrp = HRPOpt(returns)
        hrp.optimize()

        weights = hrp.clean_weights()
        self.optimal_weights = pd.DataFrame.from_dict(
            weights, orient="index", columns=["weight"]
        ).rename_axis("ticker")

    # ---------- Allocation ----------

    def allocation_plan(self, new_investment: float, min_trade_value: float = 0.0) -> Tuple[pd.DataFrame, float]:
        """Return a buy/sell plan given new capital and strategy, adjusted for fees."""
        if self.optimal_weights is None:
            raise ValueError("No optimal weights calculated. Run optimize() first.")

        if self.prices is None:
            raise ValueError("Price data is missing. Fetch prices before planning.")

        current_amounts = self.portfolio["amount"].reindex(self.optimal_weights.index, fill_value=0.0)
        total_current = current_amounts.sum()
        total_capital = new_investment + total_current  # Approximate; fees adjust amounts

        target_amounts = (self.optimal_weights["weight"] * total_capital).round(2)
        delta = target_amounts - current_amounts

        plan = self.optimal_weights.copy()
        plan["current"] = current_amounts
        plan["target"] = target_amounts
        plan["rebalance strategy"] = delta.round(2)

        # Apply minimum trade value threshold to delta
        delta[abs(delta) < min_trade_value] = 0.0

        # Fee-adjusted rebalancing
        sell_mask = delta < 0
        V_sells = -delta[sell_mask]  # Positive sell amounts
        cash_from_sells = sum(self.cash_received_from_sell(V) for V in V_sells)

        cash_available = cash_from_sells + new_investment

        buy_mask = delta > 0
        V_buys_desired = delta[buy_mask]

        # Filter buys to those that can meet min_trade_value after scaling
        valid_buy_mask = V_buys_desired >= min_trade_value
        V_buys_eligible = V_buys_desired[valid_buy_mask]
        eligible_weights = self.optimal_weights.loc[V_buys_desired.index[valid_buy_mask], "weight"]
        total_V_buy_eligible = sum(V_buys_eligible)

        s = 0.0
        if total_V_buy_eligible > 0 and cash_available > 0:
            # First pass: Scale eligible buys to fit cash_available
            def neg_s(s_val):
                if s_val < 0:
                    return np.inf
                scaled_buys = s_val * V_buys_eligible
                total_cost = sum(self.cash_needed_for_buy(V) for V in scaled_buys)
                return -s_val if total_cost <= cash_available else np.inf

            result = minimize_scalar(neg_s, bounds=(0, 1), method='bounded', tol=1e-6)
            s = result.x if result.success else 0

            # Calculate initial buys and remaining cash
            plan["adjusted_buy"] = 0.0
            plan.loc[V_buys_desired.index[valid_buy_mask], "adjusted_buy"] = (s * V_buys_eligible).round(2)

            # Check for remaining cash and redistribute to eligible buys
            total_buy_cost = sum(self.cash_needed_for_buy(V) for V in plan["adjusted_buy"])
            remaining_cash = cash_available - total_buy_cost

            if remaining_cash > 0 and s < 1:
                # Redistribute remaining cash to buys that can meet min_trade_value
                # Adjust target buy amounts based on weights and remaining cash
                weight_sum = eligible_weights.sum()
                if weight_sum > 0:
                    additional_buys = (eligible_weights / weight_sum * remaining_cash).round(2)
                    # Ensure additional buys meet min_trade_value when added to adjusted_buy
                    new_adjusted_buys = plan.loc[V_buys_desired.index[valid_buy_mask], "adjusted_buy"] + additional_buys
                    valid_additional_mask = new_adjusted_buys >= min_trade_value
                    if valid_additional_mask.any():
                        final_buys = new_adjusted_buys[valid_additional_mask]
                        # Verify total cost of final buys
                        total_final_cost = sum(self.cash_needed_for_buy(V) for V in final_buys)
                        if total_final_cost <= cash_available:
                            plan.loc[final_buys.index, "adjusted_buy"] = final_buys
                            s = 1.0  # Update s to reflect full cash usage if possible

        plan["adjusted_buy"] = plan["adjusted_buy"].round(2)
        plan["sell"] = 0.0
        plan.loc[sell_mask, "sell"] = V_sells.round(2)

        # Calculate fees for adjusted trades
        plan["fees"] = 0.0
        plan.loc[plan["adjusted_buy"] > 0, "fees"] = [self.calculate_fees(V) for V in plan.loc[plan["adjusted_buy"] > 0, "adjusted_buy"]]
        plan.loc[plan["sell"] > 0, "fees"] = [self.calculate_fees(V) for V in plan.loc[plan["sell"] > 0, "sell"]]

        # Original buy strategy (unadjusted, for new investment only)
        buys = delta[delta > 0]
        plan["buy strategy"] = 0.0
        if not buys.empty and new_investment > 0:
            plan.loc[delta > 0, "buy strategy"] = (
                buys / buys.sum() * new_investment
            ).round(2)

        return plan, s

    # ---------- Data Fetching ----------

    def fetch_prices(self, period: str = "3y", interval: str = "1d"):
        """Fetch and align price history for all portfolio tickers."""
        if self.portfolio.empty:
            raise ValueError("Portfolio is empty. Add tickers before fetching prices.")

        tickers = " ".join(self.portfolio.index)
        try:
            data = yfc.download(tickers, period=period, interval=interval)
            self.prices = data["Close"]
            if self.prices.empty:
                raise RuntimeError("No data could be fetched for the tickers.")
        except Exception as e:
            raise RuntimeError(f"Error fetching data: {e}")

        return self.prices


# ---------- Streamlit UI ----------

if __name__ == "__main__":
    st.title("Portfolio Optimization")

    portfolio = Portfolio()
    portfolio.load()

    config = {
        "ticker": st.column_config.TextColumn("Yahoo Finance Ticker", required=True),
        "amount": st.column_config.NumberColumn(
            "Amount", required=True, format="%.2f", min_value=0.0
        ),
    }

    # Edit portfolio
    edited_df = st.data_editor(
        portfolio.portfolio.reset_index(),
        column_config=config,
        use_container_width=True,
        num_rows="dynamic",
        hide_index=True,
        key="portfolio_editor",
    )
    try:
        portfolio.portfolio = edited_df.set_index("ticker")
    except ValueError as e:
        st.error(f"Error updating portfolio: {e}")
    portfolio.save()

    st.header("Portfolio Optimization")
    amount = st.number_input("Amount to invest", min_value=0.0, value=0.0)
    min_trade_value = st.number_input("Minimum trade value", min_value=0.0, value=100.0, step=10.0)

    if st.button("Optimize Portfolio"):
        try:
            portfolio.fetch_prices()
            portfolio.optimize()
            rebalance_plan, s = portfolio.allocation_plan(amount, min_trade_value=min_trade_value)
            st.subheader("Rebalance Strategy (Buy/Sell, Fee-Adjusted)")
            st.dataframe(rebalance_plan, use_container_width=True)

            if s < 0.9:
                st.warning(f"Rebalancing scaled down to {s:.2%} of target due to insufficient cash after fees.")
        except Exception as e:
            st.error(str(e))