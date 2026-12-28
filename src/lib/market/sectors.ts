// NSE sectoral indices. Each sector's stock universe is the index's full official constituent list,
// downloaded daily from niftyindices.com (see constituents.ts). The `stocks` lists below are a
// fallback used only when that download fails; refresh them if index membership drifts.
// Symbols are NSE trading symbols; Yahoo Finance tickers add ".NS".

export type Sector = {
  id: string;
  name: string;
  index: string; // Yahoo symbol of the sector index, for reference; ranking uses the stocks' average so every sector is measured the same way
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
  {
    id: "pvtbank", name: "Nifty Private Bank", index: "NIFTY_PVT_BANK.NS", niftyCsv: "ind_nifty_privatebanklist.csv",
    stocks: ["AXISBANK", "BANDHANBNK", "CUB", "FEDERALBNK", "HDFCBANK", "ICICIBANK", "IDFCFIRSTB", "INDUSINDBK", "KOTAKBANK", "RBLBANK", "YESBANK"],
  },
  {
    id: "oilgas", name: "Nifty Oil & Gas", index: "NIFTY_OIL_AND_GAS.NS", niftyCsv: "ind_niftyoilgaslist.csv",
    stocks: ["AEGISLOG", "ATGL", "BPCL", "CASTROLIND", "GAIL", "GSPL", "GUJGASLTD", "HINDPETRO", "IGL", "IOC", "MGL", "OIL", "ONGC", "PETRONET", "RELIANCE"],
  },
  {
    id: "healthcare", name: "Nifty Healthcare", index: "NIFTY_HEALTHCARE.NS", niftyCsv: "ind_niftyhealthcarelist.csv",
    stocks: ["ABBOTINDIA", "ALKEM", "APOLLOHOSP", "AUROPHARMA", "BIOCON", "CIPLA", "DIVISLAB", "DRREDDY", "FORTIS", "GLAND", "GLENMARK", "IPCALAB", "LAURUSLABS", "LUPIN", "MANKIND", "MAXHEALTH", "SUNPHARMA", "SYNGENE", "TORNTPHARM", "ZYDUSLIFE"],
  },
  {
    id: "consdur", name: "Nifty Consumer Durables", index: "NIFTY_CONSR_DURBL.NS", niftyCsv: "ind_niftyconsumerdurableslist.csv",
    stocks: ["AMBER", "BATAINDIA", "BLUESTARCO", "CENTURYPLY", "CERA", "CROMPTON", "DIXON", "HAVELLS", "KAJARIACER", "KALYANKJIL", "PGEL", "TITAN", "VGUARD", "VOLTAS", "WHIRLPOOL"],
  },
  {
    id: "chemicals", name: "Nifty Chemicals", index: "", niftyCsv: "ind_niftychemicals_list.csv",
    stocks: ["AARTIIND", "ATUL", "BAYERCROP", "CHAMBLFERT", "CLEAN", "COROMANDEL", "DEEPAKNTR", "FLUOROCHEM", "GNFC", "GODREJIND", "LINDEINDIA", "NAVINFLUOR", "PIDILITIND", "PIIND", "SOLARINDS", "SRF", "SUMICHEM", "TATACHEM", "UPL", "VINATIORGA"],
  },
  {
    id: "capmkt", name: "Nifty Capital Markets", index: "", niftyCsv: "ind_niftycapitalmarkets_list.csv",
    stocks: ["360ONE", "ANANDRATHI", "ANGELONE", "BSE", "CAMS", "CDSL", "CRISIL", "HDFCAMC", "IEX", "KFINTECH", "MCX", "MOTILALOFS", "NAM-INDIA", "NUVAMA", "UTIAMC"],
  },
  {
    id: "defence", name: "Nifty India Defence", index: "", niftyCsv: "ind_niftyindiadefence_list.csv",
    stocks: ["ASTRAMICRO", "BDL", "BEL", "BEML", "BHARATFORG", "COCHINSHIP", "CYIENTDLM", "DATAPATTNS", "GRSE", "HAL", "MAZDOCK", "MIDHANI", "PARAS", "SOLARINDS", "ZENTEC"],
  },
  {
    id: "infra", name: "Nifty Infrastructure", index: "^CNXINFRA", niftyCsv: "ind_niftyinfralist.csv",
    stocks: ["ACC", "ADANIGREEN", "ADANIPORTS", "AMBUJACEM", "APOLLOHOSP", "BHARTIARTL", "BPCL", "CONCOR", "DLF", "GAIL", "GODREJPROP", "GRASIM", "HINDPETRO", "INDHOTEL", "INDUSTOWER", "IOC", "IRCTC", "JSWENERGY", "LODHA", "LT", "MAXHEALTH", "NHPC", "NTPC", "ONGC", "POWERGRID", "RELIANCE", "SHREECEM", "TATAPOWER", "TORNTPOWER", "ULTRACEMCO"],
  },
  {
    id: "finexbank", name: "Nifty Financial Services Ex-Bank", index: "", niftyCsv: "ind_niftyfinancialservicesexbank_list.csv",
    stocks: ["BAJAJFINSV", "BAJAJHLDNG", "BAJFINANCE", "BSE", "CDSL", "CHOLAFIN", "HDFCAMC", "HDFCLIFE", "ICICIGI", "ICICIPRULI", "JIOFIN", "LICHSGFIN", "LICI", "MCX", "MUTHOOTFIN", "PFC", "RECLTD", "SBICARD", "SBILIFE", "SHRIRAMFIN"],
  },
];

export const sectorById = (id: string) => SECTORS.find((s) => s.id === id);
