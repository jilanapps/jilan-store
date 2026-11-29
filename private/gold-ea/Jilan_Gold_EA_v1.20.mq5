//+------------------------------------------------------------------+
//|                                        Jilan_Gold_EA_v1.20.mq5   |
//|  XAU/USD MT5 Expert Advisor - multi prop-account presets          |
//|  Author: Dr Asif - Jilan Apps Official (own EA, own source code)  |
//|                                                                    |
//|  STRATEGY (unchanged from v1.10): Trend-following, H1             |
//|  - Buy : EMA20 > EMA50 > EMA200, price > EMA20, RSI 50-70         |
//|  - Sell: EMA20 < EMA50 < EMA200, price < EMA20, RSI 30-50         |
//|  - 1 position at a time, NO martingale, NO grid, NO hedging       |
//|  - ATR-based SL / TP, breakeven after 1 ATR                       |
//|                                                                    |
//|  v1.20: choose the account type from a dropdown. Daily loss,      |
//|  max loss (static / trailing), risk per trade, target, news       |
//|  filter and Friday close all set themselves from the preset.      |
//|  The EA always stops BEFORE the firm's limit (safety buffer).     |
//|                                                                    |
//|  NOT a profit promise. Compile (F7), backtest, then demo first.   |
//+------------------------------------------------------------------+
#property copyright "Dr Asif - Jilan Apps Official"
#property version   "1.20"

#include <Trade\Trade.mqh>
CTrade trade;

//--- Account presets (the comment after each value is what MT5 shows in the dropdown)
enum ENUM_ACCOUNT_PRESET
{
   FP_2STEP_STANDARD_5 = 0,  // FundingPips 2-Step Standard (5% daily, 10% max)
   FP_2STEP_STANDARD_3 = 1,  // FundingPips 2-Step Standard (3% daily, 10% max)
   FP_2STEP_PRO        = 2,  // FundingPips 2-Step Pro (3% daily, 6% max)
   FP_2STEP_FLEX       = 3,  // FundingPips 2-Step Flex (4% daily, 12% max)
   FP_1STEP_FLEX_3     = 4,  // FundingPips 1-Step Flex (3% daily, 12% max)
   FP_1STEP_FLEX_2     = 5,  // FundingPips 1-Step Flex (2% daily, 12% max)
   FP_1STEP_LITE       = 6,  // FundingPips 1-Step Lite (1% daily, 2% max)
   FP_2STEP_LITE       = 7,  // FundingPips 2-Step Lite (1% daily, 2% max)
   FP_ZERO             = 8,  // FundingPips Zero / Instant (trailing 5%)
   FTMO_1STEP          = 9,  // FTMO 1-Step (3% daily, 10% trailing EOD)
   THE5ERS_BOOTCAMP    = 10, // The5ers Bootcamp (no daily, 5% max)
   CUSTOM              = 11  // Custom - use the manual inputs below
};

enum ENUM_PHASE
{
   PHASE_1      = 1, // Phase 1 / Step 1
   PHASE_2      = 2, // Phase 2 / Step 2
   PHASE_FUNDED = 3  // Funded / Master account (no target stop)
};

//--- Main inputs
input group "=== Account type (choose here) ==="
input ENUM_ACCOUNT_PRESET InpAccountType   = FP_2STEP_STANDARD_5; // Account type
input ENUM_PHASE InpPhase                  = PHASE_1;  // Phase
input double InpStartingBalance            = 0;        // Starting balance ($) 0 = auto (current balance on first run)
input double InpSafetyBufferDailyPct       = 80.0;     // EA stops at this % of the firm's DAILY limit
input double InpSafetyBufferMaxPct         = 85.0;     // EA stops at this % of the firm's MAX loss
input int    InpDayResetUtcOffset          = 99;       // Day reset time zone (UTC+x). 99 = auto from preset
input bool   InpResetSavedData             = false;    // TRUE once = forget saved start/day/halt data (new account)

input group "=== Custom preset (used only when Account type = Custom) ==="
input double InpCustomDailyLossPct         = 5.0;      // Firm daily loss % (0 = none)
input double InpCustomMaxLossPct           = 10.0;     // Firm max loss %
input bool   InpCustomMaxTrailing          = false;    // Max loss trails highest equity
input double InpCustomTargetPct            = 8.0;      // Profit target % (0 = none)
input double InpCustomRiskPct              = 0.75;     // Risk per trade %
input double InpCustomProfitLockPct        = 2.0;      // Daily profit lock % (0 = off)
input double InpCustomFloatCapPct          = 0;        // Max combined floating loss % (0 = none)

input group "=== Optional overrides (0 = use preset) ==="
input double InpRiskOverridePct            = 0;        // Risk per trade % override
input double InpProfitLockOverridePct      = 0;        // Daily profit lock % override (-1 = off)

input group "=== News filter (MT5 Economic Calendar) ==="
input bool   InpUseNewsFilter              = true;     // Block new trades near high-impact USD news
input int    InpNewsMinutes                = 10;       // Minutes before AND after news
input bool   InpCloseBeforeNews            = false;    // Also close open trade before news (forced ON for Zero)

input group "=== Trade limits ==="
input int    InpMaxTradesPerDay            = 3;        // Max trades per day
input double InpMaxSpreadPoints            = 50.0;     // Max spread in points (gold)
input double InpMaxLots                    = 0;        // Max lots (0 = auto: 5 lots per $100K)
input long   InpMagicNumber                = 20261129; // Magic number

input group "=== Strategy - H1 Trend ==="
input int    InpFastEMA                    = 20;       // Fast EMA
input int    InpSlowEMA                    = 50;       // Slow EMA
input int    InpTrendEMA                   = 200;      // Trend EMA
input int    InpRSIPeriod                  = 14;       // RSI period
input int    InpATRPeriod                  = 14;       // ATR period
input double InpATR_SL_Multiplier          = 1.5;      // SL = ATR x this
input double InpATR_TP_Multiplier          = 2.5;      // TP = ATR x this
input ENUM_TIMEFRAMES InpTimeframe         = PERIOD_H1;// Signal timeframe

input group "=== Time filter (server time) ==="
input int    InpStartHour                  = 7;        // Start hour
input int    InpEndHour                    = 21;       // End hour (exclusive)
input bool   InpCloseOnFriday              = true;     // Close all on Friday evening (forced ON for Zero)
input int    InpFridayCloseHour            = 20;       // Friday close hour (server time)

//--- Resolved preset values
string g_presetName  = "";
double g_dailyPct    = 0;     // firm daily loss % (0 = none)
double g_maxPct      = 0;     // firm max loss %
int    g_maxMode     = 0;     // 0 static, 1 trailing equity (lock at start), 2 trailing EOD balance (lock at start)
double g_targetP1    = 0;
double g_targetP2    = 0;
double g_targetPct   = 0;     // target for selected phase (0 = none)
double g_riskPct     = 0.75;
double g_lockPct     = 2.0;   // daily profit lock (0 = off)
double g_floatCapPct = 0;     // max combined floating loss (0 = none)
bool   g_newsOn      = true;
bool   g_newsClose   = false;
bool   g_fridayClose = true;
int    g_resetOffset = 3;

//--- State
int      g_hFast, g_hSlow, g_hTrend, g_hRSI, g_hATR;
double   g_startBal      = 0;
double   g_dayStartRef   = 0;   // max(balance, equity) at day reset
long     g_dayKey        = 0;
double   g_peakEquity    = 0;   // for trailing equity mode
double   g_peakEOD       = 0;   // for trailing EOD mode
int      g_tradesToday   = 0;
bool     g_halted        = false;  // permanent (max loss / target)
string   g_haltReason    = "";
bool     g_dayStopped    = false;  // only for today
string   g_dayStopReason = "";
string   g_gvPrefix      = "";

//--- News cache
datetime g_newsTimes[];
string   g_newsNames[];
datetime g_newsLoadedAt = 0;
bool     g_newsWarned   = false;

//+------------------------------------------------------------------+
//| Preset setup                                                     |
//+------------------------------------------------------------------+
void ApplyPreset()
{
   g_maxMode = 0; g_targetP1 = 0; g_targetP2 = 0; g_floatCapPct = 0;
   g_newsOn = InpUseNewsFilter; g_newsClose = InpCloseBeforeNews; g_fridayClose = InpCloseOnFriday;
   int autoOffset = 3; // FundingPips resets at 00:00 UTC+3

   switch(InpAccountType)
   {
      case FP_2STEP_STANDARD_5:
         g_presetName = "FundingPips 2-Step Standard 5%";
         g_dailyPct = 5;  g_maxPct = 10; g_targetP1 = 8;  g_targetP2 = 5; g_riskPct = 0.75; g_lockPct = 2.0; break;
      case FP_2STEP_STANDARD_3:
         g_presetName = "FundingPips 2-Step Standard 3%";
         g_dailyPct = 3;  g_maxPct = 10; g_targetP1 = 8;  g_targetP2 = 5; g_riskPct = 0.5;  g_lockPct = 1.5; break;
      case FP_2STEP_PRO:
         g_presetName = "FundingPips 2-Step Pro";
         g_dailyPct = 3;  g_maxPct = 6;  g_targetP1 = 6;  g_targetP2 = 6; g_riskPct = 0.5;  g_lockPct = 1.5; break;
      case FP_2STEP_FLEX:
         g_presetName = "FundingPips 2-Step Flex";
         g_dailyPct = 4;  g_maxPct = 12; g_targetP1 = 10; g_targetP2 = 8; g_riskPct = 0.6;  g_lockPct = 2.0; break;
      case FP_1STEP_FLEX_3:
         g_presetName = "FundingPips 1-Step Flex 3%";
         g_dailyPct = 3;  g_maxPct = 12; g_targetP1 = 12; g_targetP2 = 0; g_riskPct = 0.5;  g_lockPct = 1.5; break;
      case FP_1STEP_FLEX_2:
         g_presetName = "FundingPips 1-Step Flex 2%";
         g_dailyPct = 2;  g_maxPct = 12; g_targetP1 = 12; g_targetP2 = 0; g_riskPct = 0.35; g_lockPct = 1.0; break;
      case FP_1STEP_LITE:
         g_presetName = "FundingPips 1-Step Lite";
         g_dailyPct = 1;  g_maxPct = 2;  g_targetP1 = 6;  g_targetP2 = 0; g_riskPct = 0.25; g_lockPct = 0.75; break;
      case FP_2STEP_LITE:
         g_presetName = "FundingPips 2-Step Lite";
         g_dailyPct = 1;  g_maxPct = 2;  g_targetP1 = 6;  g_targetP2 = 3; g_riskPct = 0.25; g_lockPct = 0.75; break;
      case FP_ZERO:
         g_presetName = "FundingPips Zero (Instant)";
         g_dailyPct = 3;  g_maxPct = 5;  g_maxMode = 1; g_riskPct = 0.3; g_lockPct = 0.75;
         g_floatCapPct = 1.0;
         g_newsOn = true; g_newsClose = true; g_fridayClose = true; // Zero: hard rules
         break;
      case FTMO_1STEP:
         g_presetName = "FTMO 1-Step";
         g_dailyPct = 3;  g_maxPct = 10; g_maxMode = 2; g_targetP1 = 10; g_targetP2 = 0; g_riskPct = 0.5; g_lockPct = 1.5;
         autoOffset = 1; // FTMO day = midnight CE(S)T. Set manual 2 in summer.
         break;
      case THE5ERS_BOOTCAMP:
         g_presetName = "The5ers Bootcamp";
         g_dailyPct = 0;  g_maxPct = 5;  g_targetP1 = 6;  g_targetP2 = 6; g_riskPct = 0.5; g_lockPct = 1.5; break;
      default: // CUSTOM
         g_presetName = "Custom";
         g_dailyPct = InpCustomDailyLossPct; g_maxPct = InpCustomMaxLossPct;
         g_maxMode = InpCustomMaxTrailing ? 1 : 0;
         g_targetP1 = InpCustomTargetPct; g_targetP2 = InpCustomTargetPct;
         g_riskPct = InpCustomRiskPct; g_lockPct = InpCustomProfitLockPct;
         g_floatCapPct = InpCustomFloatCapPct;
         break;
   }

   if(InpRiskOverridePct > 0) g_riskPct = InpRiskOverridePct;
   if(InpProfitLockOverridePct > 0) g_lockPct = InpProfitLockOverridePct;
   if(InpProfitLockOverridePct < 0) g_lockPct = 0;

   if(InpPhase == PHASE_1)      g_targetPct = g_targetP1;
   else if(InpPhase == PHASE_2) g_targetPct = (g_targetP2 > 0) ? g_targetP2 : g_targetP1;
   else                         g_targetPct = 0;

   g_resetOffset = (InpDayResetUtcOffset == 99) ? autoOffset : InpDayResetUtcOffset;
}

// Zero daily limit depends on account size: 3% below $50K, 2% at $50K and above
void ApplySizeRules()
{
   if(InpAccountType == FP_ZERO)
      g_dailyPct = (g_startBal >= 50000.0) ? 2.0 : 3.0;
}

//+------------------------------------------------------------------+
//| Saved data (GlobalVariables, survive restart)                    |
//+------------------------------------------------------------------+
string GV(const string name) { return(g_gvPrefix + name); }

double GVGet(const string name, const double def)
{
   if(GlobalVariableCheck(GV(name))) return(GlobalVariableGet(GV(name)));
   return(def);
}

void GVSet(const string name, const double v) { GlobalVariableSet(GV(name), v); }

void DeleteSavedData()
{
   string names[] = {"start", "day", "dayref", "peak", "peakeod", "halt"};
   for(int i = 0; i < ArraySize(names); i++)
      if(GlobalVariableCheck(GV(names[i]))) GlobalVariableDel(GV(names[i]));
}

//+------------------------------------------------------------------+
//| Day key in the firm's reset time zone                            |
//+------------------------------------------------------------------+
datetime FirmTime() { return((datetime)((long)TimeGMT() + (long)g_resetOffset * 3600)); }

long DayKey(datetime t)
{
   MqlDateTime d; TimeToStruct(t, d);
   return((long)d.year * 10000 + d.mon * 100 + d.day);
}

double DayRefNow()
{
   return(MathMax(AccountInfoDouble(ACCOUNT_EQUITY), AccountInfoDouble(ACCOUNT_BALANCE)));
}

void StartNewDay(const long key)
{
   // FTMO style: remember the highest end-of-day balance before the new day starts
   double bal = AccountInfoDouble(ACCOUNT_BALANCE);
   if(g_maxMode == 2 && bal > g_peakEOD) { g_peakEOD = bal; GVSet("peakeod", g_peakEOD); }

   g_dayKey = key;
   g_dayStartRef = DayRefNow();
   g_dayStopped = false; g_dayStopReason = "";
   g_tradesToday = CountTradesToday();
   GVSet("day", (double)g_dayKey);
   GVSet("dayref", g_dayStartRef);
   Print("New trading day (UTC+", g_resetOffset, "). Day-start ref: ", DoubleToString(g_dayStartRef, 2));
}

//+------------------------------------------------------------------+
//| Expert initialization                                            |
//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber(InpMagicNumber);
   trade.SetDeviationInPoints(30);
   trade.SetTypeFillingBySymbol(_Symbol);

   if(StringFind(_Symbol, "XAU") < 0 && StringFind(_Symbol, "GOLD") < 0)
   {
      Print("ERROR: Attach this EA only to XAUUSD / GOLD chart. Current: ", _Symbol);
      return(INIT_PARAMETERS_INCORRECT);
   }
   if(InpSafetyBufferDailyPct <= 0 || InpSafetyBufferDailyPct > 100 ||
      InpSafetyBufferMaxPct <= 0 || InpSafetyBufferMaxPct > 100)
   {
      Print("ERROR: Safety buffer must be between 1 and 100");
      return(INIT_PARAMETERS_INCORRECT);
   }

   ApplyPreset();
   if(g_maxPct <= 0)
   {
      Print("ERROR: Max loss % must be above 0");
      return(INIT_PARAMETERS_INCORRECT);
   }

   g_gvPrefix = "JGEA_" + IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)) + "_" +
                IntegerToString(InpMagicNumber) + "_";
   if(InpResetSavedData) { DeleteSavedData(); Print("Saved data cleared. Set 'Reset saved data' back to false."); }

   // Starting balance: input, else saved, else current balance (saved for next time)
   if(InpStartingBalance > 0) g_startBal = InpStartingBalance;
   else
   {
      g_startBal = GVGet("start", 0);
      if(g_startBal <= 0) g_startBal = AccountInfoDouble(ACCOUNT_BALANCE);
   }
   GVSet("start", g_startBal);
   ApplySizeRules();

   g_peakEquity = MathMax(GVGet("peak", g_startBal), g_startBal);
   g_peakEOD    = MathMax(GVGet("peakeod", g_startBal), g_startBal);
   GVSet("peak", g_peakEquity);
   GVSet("peakeod", g_peakEOD);

   // Permanent halt survives restart (so a breach is never traded through)
   if(GVGet("halt", 0) > 0.5)
   {
      g_halted = true;
      g_haltReason = "Halted earlier (max loss or target). Set 'Reset saved data' = true to clear.";
   }

   // Day start survives restart
   long today = DayKey(FirmTime());
   if((long)GVGet("day", 0) == today && GVGet("dayref", 0) > 0)
   {
      g_dayKey = today;
      g_dayStartRef = GVGet("dayref", 0);
      g_tradesToday = CountTradesToday();
   }
   else StartNewDay(today);

   g_hFast  = iMA(_Symbol, InpTimeframe, InpFastEMA,  0, MODE_EMA, PRICE_CLOSE);
   g_hSlow  = iMA(_Symbol, InpTimeframe, InpSlowEMA,  0, MODE_EMA, PRICE_CLOSE);
   g_hTrend = iMA(_Symbol, InpTimeframe, InpTrendEMA, 0, MODE_EMA, PRICE_CLOSE);
   g_hRSI   = iRSI(_Symbol, InpTimeframe, InpRSIPeriod, PRICE_CLOSE);
   g_hATR   = iATR(_Symbol, InpTimeframe, InpATRPeriod);
   if(g_hFast == INVALID_HANDLE || g_hSlow == INVALID_HANDLE || g_hTrend == INVALID_HANDLE ||
      g_hRSI == INVALID_HANDLE || g_hATR == INVALID_HANDLE)
   {
      Print("ERROR: Failed to create indicator handles");
      return(INIT_FAILED);
   }

   if(MQLInfoInteger(MQL_TESTER) && g_newsOn)
      Print("NOTE: Economic Calendar does not work in Strategy Tester - news filter is OFF in backtest.");

   Print("Jilan Gold EA v1.20 | ", g_presetName, " | Start: ", DoubleToString(g_startBal, 2),
         " | Daily: ", g_dailyPct, "% | Max: ", g_maxPct, "% (mode ", g_maxMode, ")",
         " | Risk: ", g_riskPct, "% | Target: ", g_targetPct, "%");
   EventSetTimer(30);
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason)
{
   EventKillTimer();
   if(g_hFast  != INVALID_HANDLE) IndicatorRelease(g_hFast);
   if(g_hSlow  != INVALID_HANDLE) IndicatorRelease(g_hSlow);
   if(g_hTrend != INVALID_HANDLE) IndicatorRelease(g_hTrend);
   if(g_hRSI   != INVALID_HANDLE) IndicatorRelease(g_hRSI);
   if(g_hATR   != INVALID_HANDLE) IndicatorRelease(g_hATR);
   Comment("");
}

// Timer keeps the guards and panel alive even when ticks are slow
void OnTimer() { Guard(); DrawPanel(); }

//+------------------------------------------------------------------+
//| Helpers                                                          |
//+------------------------------------------------------------------+
double GetBuffer(int handle, int shift)
{
   double buf[1];
   if(CopyBuffer(handle, 0, shift, 1, buf) < 1) return(0);
   return(buf[0]);
}

int CountTradesToday()
{
   // trades since the firm's day start (converted back to server time)
   MqlDateTime d; TimeToStruct(FirmTime(), d);
   d.hour = 0; d.min = 0; d.sec = 0;
   datetime firmMidnight = StructToTime(d);
   long serverShift = (long)TimeTradeServer() - (long)TimeGMT();
   datetime from = (datetime)((long)firmMidnight - (long)g_resetOffset * 3600 + serverShift);
   if(!HistorySelect(from, TimeCurrent() + 60)) return(0);
   int n = 0;
   for(int i = HistoryDealsTotal() - 1; i >= 0; i--)
   {
      ulong tk = HistoryDealGetTicket(i);
      if(tk == 0) continue;
      if(HistoryDealGetString(tk, DEAL_SYMBOL) != _Symbol) continue;
      if(HistoryDealGetInteger(tk, DEAL_MAGIC) != InpMagicNumber) continue;
      if(HistoryDealGetInteger(tk, DEAL_ENTRY) == DEAL_ENTRY_IN) n++;
   }
   return(n);
}

bool HasOpenPosition()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
         return(true);
   }
   return(false);
}

// Floating loss of ALL open positions on the account (firm counts all of them)
double FloatingLoss()
{
   double pl = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      pl += PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
   }
   return((pl < 0) ? -pl : 0);
}

void CloseAllPositions()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
         trade.PositionClose(ticket);
   }
}

//+------------------------------------------------------------------+
//| Limits in money                                                  |
//+------------------------------------------------------------------+
// Firm's max-loss floor (equity must stay above it)
double FirmMaxFloor()
{
   double lossAmt = g_startBal * g_maxPct / 100.0;
   if(g_maxMode == 1) return(MathMin(g_peakEquity - lossAmt, g_startBal)); // trails, locks at start
   if(g_maxMode == 2) return(MathMin(g_peakEOD - lossAmt, g_startBal));    // trails EOD, locks at start
   return(g_startBal - lossAmt);                                           // static
}

// EA's own max-loss floor (stops earlier by safety buffer)
double EAMaxFloor()
{
   double lossAmt = g_startBal * g_maxPct / 100.0;
   return(FirmMaxFloor() + lossAmt * (1.0 - InpSafetyBufferMaxPct / 100.0));
}

double FirmDailyAmt()
{
   if(g_dailyPct <= 0) return(0);
   // stricter of (% of start) and (% of day-start)
   return(MathMin(g_dayStartRef, g_startBal) * g_dailyPct / 100.0);
}

double EADailyFloor()
{
   if(g_dailyPct <= 0) return(0);
   return(g_dayStartRef - FirmDailyAmt() * InpSafetyBufferDailyPct / 100.0);
}

double DailyRoomLeft()
{
   if(g_dailyPct <= 0) return(-1); // no daily limit
   return(AccountInfoDouble(ACCOUNT_EQUITY) - EADailyFloor());
}

double MaxRoomLeft() { return(AccountInfoDouble(ACCOUNT_EQUITY) - EAMaxFloor()); }

double EAFloatCap()
{
   if(g_floatCapPct <= 0) return(0);
   return(g_startBal * g_floatCapPct / 100.0 * InpSafetyBufferMaxPct / 100.0);
}

//+------------------------------------------------------------------+
//| Guards - run on every tick and timer                             |
//+------------------------------------------------------------------+
void PermanentHalt(const string why)
{
   g_halted = true;
   g_haltReason = why;
   GVSet("halt", 1);
   Print(why, " - closing all. EA stopped.");
   CloseAllPositions();
}

void DayStop(const string why, const bool closeAll)
{
   if(!g_dayStopped) Print(why);
   g_dayStopped = true;
   g_dayStopReason = why;
   if(closeAll) CloseAllPositions();
}

void Guard()
{
   long today = DayKey(FirmTime());
   if(today != g_dayKey) StartNewDay(today);
   if(g_halted) return;

   double equity  = AccountInfoDouble(ACCOUNT_EQUITY);
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);

   // trailing equity peak (Zero / custom trailing)
   if(g_maxMode == 1 && equity > g_peakEquity) { g_peakEquity = equity; GVSet("peak", g_peakEquity); }

   // 1) Max loss (with buffer) -> permanent stop
   if(equity <= EAMaxFloor())
   {
      PermanentHalt("MAX LOSS STOP: equity " + DoubleToString(equity, 2) +
                    " reached EA floor " + DoubleToString(EAMaxFloor(), 2));
      return;
   }

   // 2) Target reached -> permanent stop (not in funded phase)
   if(g_targetPct > 0)
   {
      double profitPct = (balance - g_startBal) / g_startBal * 100.0;
      if(profitPct >= g_targetPct && !HasOpenPosition())
      {
         PermanentHalt("TARGET REACHED: " + DoubleToString(profitPct, 2) + "% - phase done");
         return;
      }
   }

   // 3) Daily loss (with buffer) -> stop today, close trade
   if(g_dailyPct > 0 && equity <= EADailyFloor())
      DayStop("DAILY LOSS STOP: no more trades today", true);

   // 4) Floating loss cap (Zero 1%)
   double cap = EAFloatCap();
   if(cap > 0 && FloatingLoss() >= cap)
      DayStop("FLOATING LOSS CAP hit - trade closed", true);

   // 5) Daily profit lock (new trades only; open trade keeps SL/TP + breakeven)
   if(g_lockPct > 0 && g_dayStartRef > 0 &&
      (equity - g_dayStartRef) / g_dayStartRef * 100.0 >= g_lockPct)
      DayStop("DAILY PROFIT LOCK: good day, no new trades", false);

   // 6) News: close before news if preset requires
   if(g_newsOn && g_newsClose && HasOpenPosition())
   {
      string nm = "";
      if(NewsWithin(InpNewsMinutes + 2, InpNewsMinutes, nm))
      {
         Print("Closing before high-impact news: ", nm);
         CloseAllPositions();
      }
   }

   // 7) Friday close
   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   if(g_fridayClose && dt.day_of_week == 5 && dt.hour >= InpFridayCloseHour && HasOpenPosition())
      CloseAllPositions();
}

//+------------------------------------------------------------------+
//| News filter (MT5 Economic Calendar, server time)                 |
//+------------------------------------------------------------------+
void LoadNews()
{
   datetime now = TimeTradeServer();
   if(g_newsLoadedAt > 0 && (long)now - (long)g_newsLoadedAt < 900) return; // refresh every 15 min
   g_newsLoadedAt = now;
   ArrayResize(g_newsTimes, 0);
   ArrayResize(g_newsNames, 0);

   MqlCalendarValue values[];
   ResetLastError();
   int n = CalendarValueHistory(values, now - 3600, now + 86400, NULL, "USD");
   if(n < 0)
   {
      if(!g_newsWarned)
      {
         Print("WARNING: Economic Calendar not available (error ", GetLastError(),
               "). News filter cannot work on this terminal.");
         g_newsWarned = true;
      }
      return;
   }
   for(int i = 0; i < n; i++)
   {
      MqlCalendarEvent ev;
      if(!CalendarEventById(values[i].event_id, ev)) continue;
      if(ev.importance != CALENDAR_IMPORTANCE_HIGH) continue;
      int k = ArraySize(g_newsTimes);
      ArrayResize(g_newsTimes, k + 1);
      ArrayResize(g_newsNames, k + 1);
      g_newsTimes[k] = values[i].time;
      g_newsNames[k] = ev.name;
   }
}

// true if a high-impact USD event is within [now - after, now + before] minutes
bool NewsWithin(const int minsBefore, const int minsAfter, string &name)
{
   if(MQLInfoInteger(MQL_TESTER)) return(false);
   LoadNews();
   datetime now = TimeTradeServer();
   for(int i = 0; i < ArraySize(g_newsTimes); i++)
   {
      if(now >= g_newsTimes[i] - minsBefore * 60 && now <= g_newsTimes[i] + minsAfter * 60)
      {
         name = g_newsNames[i] + " @ " + TimeToString(g_newsTimes[i], TIME_DATE | TIME_MINUTES);
         return(true);
      }
   }
   return(false);
}

//+------------------------------------------------------------------+
//| Lot size - capped so one SL never breaks the rules               |
//+------------------------------------------------------------------+
double CalculateLotSize(double slDistancePrice)
{
   if(slDistancePrice <= 0) return(0);

   double balance   = AccountInfoDouble(ACCOUNT_BALANCE);
   double riskMoney = balance * g_riskPct / 100.0;

   // never risk more than half of the room left today / overall
   double dRoom = DailyRoomLeft();
   if(dRoom >= 0) riskMoney = MathMin(riskMoney, dRoom * 0.5);
   riskMoney = MathMin(riskMoney, MaxRoomLeft() * 0.5);
   double cap = EAFloatCap();
   if(cap > 0) riskMoney = MathMin(riskMoney, (cap - FloatingLoss()) * 0.8);
   if(riskMoney <= 0) return(0);

   double tickValue = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSize  = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   if(tickValue <= 0 || tickSize <= 0) return(0);

   double lossPerLot = (slDistancePrice / tickSize) * tickValue;
   if(lossPerLot <= 0) return(0);

   double lots    = riskMoney / lossPerLot;
   double minLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double stepLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(stepLot <= 0) stepLot = 0.01;

   lots = MathFloor(lots / stepLot) * stepLot;
   if(lots < minLot) return(0);   // v1.20: never round UP to min lot (would exceed risk)
   lots = MathMin(lots, maxLot);
   double capLots = (InpMaxLots > 0) ? InpMaxLots : 5.0 * g_startBal / 100000.0;
   if(capLots >= minLot) lots = MathMin(lots, capLots);
   lots = MathFloor(lots / stepLot) * stepLot;
   return(NormalizeDouble(lots, 2));
}

void ManageBreakeven()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl      = PositionGetDouble(POSITION_SL);
      double tp      = PositionGetDouble(POSITION_TP);
      double current = PositionGetDouble(POSITION_PRICE_CURRENT);
      long   type    = PositionGetInteger(POSITION_TYPE);
      double atr     = GetBuffer(g_hATR, 1);
      if(atr <= 0) continue;

      double profitDist = (type == POSITION_TYPE_BUY) ? (current - openPrice) : (openPrice - current);
      if(profitDist >= atr * 1.0)
      {
         double newSL = (type == POSITION_TYPE_BUY) ? openPrice + atr * 0.1 : openPrice - atr * 0.1;
         newSL = NormalizeDouble(newSL, _Digits);
         if((type == POSITION_TYPE_BUY && newSL > sl) ||
            (type == POSITION_TYPE_SELL && (sl == 0 || newSL < sl)))
            trade.PositionModify(ticket, newSL, tp);
      }
   }
}

//+------------------------------------------------------------------+
//| On-chart panel                                                   |
//+------------------------------------------------------------------+
void DrawPanel()
{
   double dRoom = DailyRoomLeft();
   string daily = (dRoom < 0) ? "no daily limit" : ("$" + DoubleToString(MathMax(dRoom, 0), 2));
   string status = "TRADING";
   if(g_halted) status = "HALTED: " + g_haltReason;
   else if(g_dayStopped) status = "STOPPED TODAY: " + g_dayStopReason;

   string news = "off";
   if(g_newsOn)
   {
      if(MQLInfoInteger(MQL_TESTER)) news = "off in tester";
      else { string nm = ""; news = NewsWithin(InpNewsMinutes, InpNewsMinutes, nm) ? ("BLOCKED: " + nm) : "clear"; }
   }

   string phase = (InpPhase == PHASE_1) ? "Phase 1" : (InpPhase == PHASE_2 ? "Phase 2" : "Funded");
   Comment("Jilan Gold EA v1.20\n",
           "Account: ", g_presetName, " (", phase, ")\n",
           "Start: $", DoubleToString(g_startBal, 2),
           "   Equity: $", DoubleToString(AccountInfoDouble(ACCOUNT_EQUITY), 2), "\n",
           "Firm daily ", DoubleToString(g_dailyPct, 1), "% | max ", DoubleToString(g_maxPct, 1), "%",
           (g_maxMode == 0 ? " static" : " trailing"), "\n",
           "Daily room left: ", daily, "\n",
           "Max-loss room left: $", DoubleToString(MathMax(MaxRoomLeft(), 0), 2), "\n",
           "Risk/trade: ", DoubleToString(g_riskPct, 2), "%   Target: ",
           (g_targetPct > 0 ? DoubleToString(g_targetPct, 1) + "%" : "none"), "\n",
           "Trades today: ", g_tradesToday, " / ", InpMaxTradesPerDay, "\n",
           "News: ", news, "\n",
           "Status: ", status);
}

//+------------------------------------------------------------------+
//| Main tick                                                        |
//+------------------------------------------------------------------+
void OnTick()
{
   Guard();
   DrawPanel();
   if(g_halted) return;

   // breakeven first (also after profit lock)
   if(HasOpenPosition()) ManageBreakeven();

   if(g_dayStopped) return;
   if(HasOpenPosition()) return;                 // one trade at a time
   if(g_tradesToday >= InpMaxTradesPerDay) return;

   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   if(g_fridayClose && dt.day_of_week == 5 && dt.hour >= InpFridayCloseHour) return;
   if(dt.hour < InpStartHour || dt.hour >= InpEndHour) return;

   long spread = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);
   if(spread > InpMaxSpreadPoints) return;

   if(g_newsOn)
   {
      string nm = "";
      // Zero: also must not HOLD during news, so keep a longer gap before news
      int before = g_newsClose ? InpNewsMinutes * 6 : InpNewsMinutes;
      if(NewsWithin(before, InpNewsMinutes, nm)) return;
   }

   double emaFast  = GetBuffer(g_hFast, 1);
   double emaSlow  = GetBuffer(g_hSlow, 1);
   double emaTrend = GetBuffer(g_hTrend, 1);
   double rsi      = GetBuffer(g_hRSI, 1);
   double atr      = GetBuffer(g_hATR, 1);
   if(emaFast == 0 || emaSlow == 0 || emaTrend == 0 || atr <= 0) return;

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);

   bool buySignal  = (emaFast > emaSlow && emaSlow > emaTrend && ask > emaFast && rsi > 50 && rsi < 70);
   bool sellSignal = (emaFast < emaSlow && emaSlow < emaTrend && bid < emaFast && rsi < 50 && rsi > 30);
   if(!buySignal && !sellSignal) return;

   double slDist = atr * InpATR_SL_Multiplier;
   double tpDist = atr * InpATR_TP_Multiplier;
   double lots = CalculateLotSize(slDist);
   if(lots <= 0) return;

   bool opened = false;
   if(buySignal)
      opened = trade.Buy(lots, _Symbol, ask, NormalizeDouble(ask - slDist, _Digits),
                         NormalizeDouble(ask + tpDist, _Digits), "JGEA-BUY");
   else
      opened = trade.Sell(lots, _Symbol, bid, NormalizeDouble(bid + slDist, _Digits),
                          NormalizeDouble(bid - tpDist, _Digits), "JGEA-SELL");

   if(opened && (trade.ResultRetcode() == TRADE_RETCODE_DONE || trade.ResultRetcode() == TRADE_RETCODE_PLACED))
   {
      g_tradesToday++;
      Print((buySignal ? "BUY" : "SELL"), " opened. Lots: ", lots, " ATR: ", DoubleToString(atr, 2),
            " Trades today: ", g_tradesToday);
   }
   else
      Print("Order failed: ", trade.ResultRetcode(), " ", trade.ResultRetcodeDescription());
}
//+------------------------------------------------------------------+
