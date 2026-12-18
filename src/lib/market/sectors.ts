// NSE sectoral indices. Each sector's stock universe is the index's full official constituent list,
// downloaded daily from niftyindices.com (see constituents.ts). The `stocks` lists below are a
// fallback used only when that download fails; refresh them if index membership drifts.
// Symbols are NSE trading symbols; Yahoo Finance tickers add ".NS".

export type Sector = {
  id: string;
  name: string;
  index: string; // Yahoo symbol of the NSE sectoral index
  niftyCsv?: string; // constituent file name on niftyindices.com
  stocks: string[]; // fallback constituents (NSE symbols)
};

export const SECTORS: Sector[] = [
  {
    id: "bank", name: "Nifty Bank", index: "^NSEBANK", niftyCsv: "ind_niftybanklist.csv",
    stocks: ["AUBANK", "AXISBANK", "BANKBARODA", "CANBK", "FEDERALBNK", "HDFCBANK", "ICICIBANK", "IDFCFIRSTB", "INDUSINDBK", "KOTAKBANK", "PNB", "SBIN", "UNIONBANK", "YESBANK"],
  },
  {
    id: "it", name: "Nifty IT", index: "^CNXIT", niftyCsv: "ind_niftyitlist.csv",
    stocks: ["COFORGE", "HCLTECH", "INFY", "LTIM", "MPHASIS", "OFSS", "PERSISTENT", "TCS", "TECHM", "WIPRO"],
  },
  {
    id: "auto", name: "Nifty Auto", index: "^CNXAUTO", niftyCsv: "ind_niftyautolist.csv",
    stocks: ["ASHOKLEY", "BAJAJ-AUTO", "BHARATFORG", "BOSCHLTD", "EICHERMOT", "EXIDEIND", "HEROMOTOCO", "M&M", "MARUTI", "MOTHERSON", "SONACOMS", "TIINDIA", "TVSMOTOR", "TMPV", "UNOMINDA"],
  },
  {
    id: "pharma", name: "Nifty Pharma", index: "^CNXPHARMA", niftyCsv: "ind_niftypharmalist.csv",
    stocks: ["ABBOTINDIA", "AJANTPHARM", "ALKEM", "AUROPHARMA", "BIOCON", "CIPLA", "DIVISLAB", "DRREDDY", "GLAND", "GLENMARK", "GRANULES", "IPCALAB", "JBCHEPHARM", "LAURUSLABS", "LUPIN", "MANKIND", "NATCOPHARM", "SUNPHARMA", "TORNTPHARM", "ZYDUSLIFE"],
  },
  {
    id: "fmcg", name: "Nifty FMCG", index: "^CNXFMCG", niftyCsv: "ind_niftyfmcglist.csv",
    stocks: ["BRITANNIA", "COLPAL", "DABUR", "EMAMILTD", "GODREJCP", "HINDUNILVR", "ITC", "MARICO", "NESTLEIND", "PATANJALI", "RADICO", "TATACONSUM", "UBL", "UNITDSPR", "VBL"],
  },
  {
    id: "metal", name: "Nifty Metal", index: "^CNXMETAL", niftyCsv: "ind_niftymetallist.csv",
    stocks: ["ADANIENT", "APLAPOLLO", "HINDALCO", "HINDCOPPER", "HINDZINC", "JINDALSTEL", "JSL", "JSWSTEEL", "LLOYDSME", "NATIONALUM", "NMDC", "SAIL", "TATASTEEL", "VEDL", "WELCORP"],
  },
  {
    id: "realty", name: "Nifty Realty", index: "^CNXREALTY", niftyCsv: "ind_niftyrealtylist.csv",
    stocks: ["ANANTRAJ", "BRIGADE", "DLF", "GODREJPROP", "LODHA", "OBEROIRLTY", "PHOENIXLTD", "PRESTIGE", "SIGNATURE", "SOBHA"],
  },
  {
    id: "energy", name: "Nifty Energy", index: "^CNXENERGY", niftyCsv: "ind_niftyenergylist.csv",
    stocks: ["ABB", "ADANIENSOL", "ADANIGREEN", "ADANIPOWER", "BHEL", "BPCL", "CASTROLIND", "CESC", "CGPOWER", "COALINDIA", "GAIL", "GUJGASLTD", "HINDPETRO", "IGL", "INOXWIND", "IOC", "JSWENERGY", "MGL", "NHPC", "NLCINDIA", "NTPC", "OIL", "ONGC", "PETRONET", "POWERGRID", "RELIANCE", "SIEMENS", "SJVN", "SUZLON", "TATAPOWER", "TORNTPOWER"],
  },
  {
    id: "psubank", name: "Nifty PSU Bank", index: "^CNXPSUBANK", niftyCsv: "ind_niftypsubanklist.csv",
    stocks: ["BANKBARODA", "BANKINDIA", "CANBK", "CENTRALBK", "INDIANB", "IOB", "MAHABANK", "PNB", "PSB", "SBIN", "UCOBANK", "UNIONBANK"],
  },
  {
    id: "finserv", name: "Nifty Financial Services", index: "NIFTY_FIN_SERVICE.NS", niftyCsv: "ind_niftyfinancelist.csv",
    stocks: ["AXISBANK", "BAJAJFINSV", "BAJFINANCE", "BSE", "CHOLAFIN", "HDFCBANK", "HDFCLIFE", "ICICIBANK", "ICICIGI", "ICICIPRULI", "JIOFIN", "KOTAKBANK", "LICHSGFIN", "MUTHOOTFIN", "PFC", "RECLTD", "SBICARD", "SBILIFE", "SBIN", "SHRIRAMFIN"],
  },
  {
    id: "media", name: "Nifty Media", index: "^CNXMEDIA", niftyCsv: "ind_niftymedialist.csv",
    stocks: ["DISHTV", "HATHWAY", "NAZARA", "NETWORK18", "PVRINOX", "SAREGAMA", "SUNTV", "TIPSMUSIC", "TV18BRDCST", "ZEEL"],
  },
];

export const sectorById = (id: string) => SECTORS.find((s) => s.id === id);
