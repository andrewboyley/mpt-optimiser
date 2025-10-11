from yfinance_cache import Ticker as YfcTicker

class Ticker:
    def __init__(self, symbol: str, value: float = 0.0):
        self.symbol = symbol
        self.value = value
        self.data = YfcTicker(symbol)
        