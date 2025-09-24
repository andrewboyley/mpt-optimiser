import streamlit as st
from portfolio.portfolio import Portfolio
from portfolio.position import Position
from portfolio.data_manager import DataManager

# ---------------------------
# Page layout
# ---------------------------
st.set_page_config(page_title="Portfolio Manager")
st.title("Portfolio Manager")

# ---------------------------
# Initialize session state
# ---------------------------
if "portfolio" not in st.session_state:
    st.session_state.portfolio = Portfolio()

if "data_manager" not in st.session_state:
    st.session_state.data_manager = DataManager()

# ---------------------------
# Cache Status (Sidebar)
# ---------------------------
data_manager = st.session_state.data_manager

# ---------------------------
# Display Portfolio
# ---------------------------
portfolio = st.session_state.portfolio

if portfolio.positions:
    st.subheader("Current Portfolio")
    
    # Create columns for the table
    cols = st.columns([2, 2, 2, 2, 1])
    with cols[0]:
        st.write("**Ticker**")
    with cols[1]:
        st.write("**Shares**")
    with cols[2]:
        st.write("**Current Price**")
    with cols[3]:
        st.write("**Market Value**")
    with cols[4]:
        st.write("**Action**")
    
    # Display each position
    for i, position in enumerate(portfolio.positions):
        cols = st.columns([2, 2, 2, 2, 1])
        
        with cols[0]:
            st.write(position.ticker_name)
        with cols[1]:
            st.write(f"{position.shares:.2f}")
        with cols[2]:
            price = position.current_price
            st.write(f"${price:.2f}" if price else "Loading...")
        with cols[3]:
            value = position.market_value
            st.write(f"${value:.2f}" if value else "Loading...")
        with cols[4]:
            if st.button("🗑️", key=f"remove_{i}"):
                portfolio.remove_position(position.ticker_name)
                st.rerun()
    
    # Show total portfolio value
    total_value = portfolio.total_market_value
    if total_value is not None:
        st.metric("Total Portfolio Value", f"${total_value:.2f}")
    else:
        st.info("Loading portfolio value...")
        
else:
    st.info("No positions in portfolio. Add some positions to get started!")

@st.dialog("Add New Position")
def add_position_dialog():
    with st.form("add_position_form", clear_on_submit=False):
        ticker = st.text_input("Ticker Symbol").upper()
        shares = st.number_input("Number of Shares", min_value=0.0, step=1.0)
        submitted = st.form_submit_button("Add Position")
        
        if submitted and ticker:
            # Show loading feedback while validating
            with st.spinner(f"Validating ticker {ticker}..."):
                try:

                    # Create position (this will validate the ticker)
                    position = Position(ticker, shares)
                    
                    # Show success message for validation
                    st.info(f"✅ Ticker {ticker} validated successfully!")
                    
                    # Add to portfolio
                    st.session_state.portfolio.add_position(position)
                    
                    st.success(f"Added {ticker} with {shares} shares to portfolio.")
                    # Close dialog and refresh main page after successful addition
                    st.rerun()
                    
                except ValueError as e:
                    st.error(f"❌ {e}")
                    # Keep dialog open to show error message

if st.button("Add New Position"):
    add_position_dialog()