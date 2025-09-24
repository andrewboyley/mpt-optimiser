from typing import List, Optional
from datetime import datetime
from portfolio.position import Position


class Portfolio:
    """Represents a collection of positions."""

    def __init__(self, positions: Optional[List[Position]] = None):
        self.positions: List[Position] = positions or []

        self.last_updated: datetime = datetime.now()

        self._validate_unique_tickers()

    def _validate_unique_tickers(self):
        tickers = [p.ticker_name for p in self.positions]
        if len(tickers) != len(set(tickers)):
            raise ValueError("Duplicate tickers found in portfolio.")
        
    def add_position(self, position: Position):
        if any(p.ticker_name == position.ticker_name for p in self.positions):
            raise ValueError(f"Position with ticker {position.ticker_name} already exists.")
        self.positions.append(position)
        self.last_updated = datetime.now()
    
    def remove_position(self, ticker_name: str):
        """Remove position by ticker name."""
        ticker_name = ticker_name.upper()
        self.positions = [p for p in self.positions if p.ticker_name != ticker_name]
        self.last_updated = datetime.now()
    
    @property
    def total_market_value(self) -> Optional[float]:
        """Calculate total market value of all positions."""
        values = [p.market_value for p in self.positions]
        if None in values:
            return None
        return sum(values)
    
    def get_position(self, ticker_name: str) -> Optional[Position]:
        """Get position by ticker name."""
        ticker_name = ticker_name.upper()
        for position in self.positions:
            if position.ticker_name == ticker_name:
                return position
        return None
    
    def __repr__(self):
        return f"Portfolio(positions={len(self.positions)}, last_updated={self.last_updated})"

