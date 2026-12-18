// NSE sectoral indices and the large, liquid stocks we rank inside each one.
// Symbols are Yahoo Finance tickers (".NS" = NSE). Update the stock lists if index membership changes.

export type Sector = {
  id: string;
  name: string;
  index: string; // Yahoo symbol of the NSE sectoral index
  stocks: string[]; // NSE symbols, without the .NS suffix
};

export const SECTORS: Sector[] = [
  { id: "bank", name: "Nifty Bank", index: "^NSEBANK", stocks: ["HDFCBANK", "ICICIBANK", "SBIN", "KOTAKBANK", "AXISBANK", "INDUSINDBK", "BANKBARODA", "PNB", "FEDERALBNK", "IDFCFIRSTB", "AUBANK", "CANBK"] },
  { id: "it", name: "Nifty IT", index: "^CNXIT", stocks: ["TCS", "INFY", "HCLTECH", "WIPRO", "TECHM", "LTIM", "PERSISTENT", "COFORGE", "MPHASIS", "LTTS"] },
  { id: "auto", name: "Nifty Auto", index: "^CNXAUTO", stocks: ["MARUTI", "M&M", "BAJAJ-AUTO", "EICHERMOT", "HEROMOTOCO", "TVSMOTOR", "ASHOKLEY", "BOSCHLTD", "MOTHERSON", "BHARATFORG"] },
  { id: "pharma", name: "Nifty Pharma", index: "^CNXPHARMA", stocks: ["SUNPHARMA", "CIPLA", "DRREDDY", "DIVISLAB", "LUPIN", "AUROPHARMA", "TORNTPHARM", "ZYDUSLIFE", "ALKEM", "GLENMARK"] },
  { id: "fmcg", name: "Nifty FMCG", index: "^CNXFMCG", stocks: ["HINDUNILVR", "ITC", "NESTLEIND", "BRITANNIA", "TATACONSUM", "DABUR", "GODREJCP", "MARICO", "COLPAL", "VBL"] },
  { id: "metal", name: "Nifty Metal", index: "^CNXMETAL", stocks: ["TATASTEEL", "JSWSTEEL", "HINDALCO", "VEDL", "JINDALSTEL", "SAIL", "NMDC", "NATIONALUM", "HINDZINC", "APLAPOLLO"] },
  { id: "realty", name: "Nifty Realty", index: "^CNXREALTY", stocks: ["DLF", "GODREJPROP", "LODHA", "OBEROIRLTY", "PRESTIGE", "PHOENIXLTD", "BRIGADE", "SOBHA"] },
  { id: "energy", name: "Nifty Energy", index: "^CNXENERGY", stocks: ["RELIANCE", "NTPC", "POWERGRID", "ONGC", "COALINDIA", "BPCL", "IOC", "TATAPOWER", "ADANIGREEN", "GAIL"] },
  { id: "psubank", name: "Nifty PSU Bank", index: "^CNXPSUBANK", stocks: ["SBIN", "BANKBARODA", "PNB", "CANBK", "UNIONBANK", "INDIANB", "BANKINDIA", "IOB", "MAHABANK"] },
  { id: "finserv", name: "Nifty Financial Services", index: "NIFTY_FIN_SERVICE.NS", stocks: ["BAJFINANCE", "BAJAJFINSV", "SBILIFE", "HDFCLIFE", "SHRIRAMFIN", "CHOLAFIN", "ICICIGI", "PFC", "RECLTD", "MUTHOOTFIN"] },
  { id: "media", name: "Nifty Media", index: "^CNXMEDIA", stocks: ["ZEEL", "SUNTV", "PVRINOX", "NAZARA", "NETWORK18", "DBCORP", "SAREGAMA", "TIPSMUSIC"] },
];

export const sectorById = (id: string) => SECTORS.find((s) => s.id === id);
