from typing import Dict, Any


def get_compliance_disclosures() -> Dict[str, Any]:
    return {
        "platform_classification": "Research & Decision-Support Software (Non-Custodial, Non-Advisory)",
        "sebi_notice": "FINVEST AI is an analytical research tool. It is not registered as a SEBI Investment Adviser (IA) or Research Analyst (RA) and does not execute trades or manage client funds.",
        "forecast_governance": "All price projections represent probabilistic out-of-sample model ranges with explicit confidence intervals and baseline comparisons.",
        "ipo_gmp_policy": "Any Grey Market Premium (GMP) figure shown is strictly labeled as unofficial, unverified market chatter.",
    }
