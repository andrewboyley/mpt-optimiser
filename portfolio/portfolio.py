from .ticker import Ticker
from typing import Dict, Optional
import pandas as pd
import os


class Portfolio:
    def __init__(self):
        self.tickers: Dict[str, Ticker] = {}
        self.period = "3yr"
        self.interval = "1d"
        self.data_dir = "./"
        self.portfolio_file = "portfolio.csv"

    def add_ticker(self, ticker: str, value: float) -> None:
        self.tickers[ticker] = Ticker(ticker, value)

    def load_csv(self, filepath: Optional[str] = None) -> None:
        if filepath is None:
            filepath = self._get_full_filepath()
        df = pd.read_csv(filepath)
        for _, row in df.iterrows():
            self.add_ticker(row["ticker"], row["value"])

    def save_to_csv(self) -> None:
        if not os.path.exists(self.data_dir):
            os.makedirs(self.data_dir)
        df = self._tickers_to_df()
        df.to_csv(self._get_full_filepath(), index=False)

    def _tickers_to_df(self) -> pd.DataFrame:
        return pd.DataFrame(
            {
                "ticker": list(self.tickers.keys()),
                "value": [ticker.value for ticker in self.tickers.values()],
            }
        )

    def _get_full_filepath(self) -> str:
        return os.path.join(self.data_dir, self.portfolio_file)
