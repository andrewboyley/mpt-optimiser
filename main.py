from portfolio.portfolio import Portfolio

if __name__ == "__main__":
    portfolio = Portfolio()
    portfolio.load_csv()
    portfolio.save_to_csv()
