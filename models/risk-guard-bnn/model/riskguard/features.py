"""Feature encoding and input validation for EVM Risk Guard.

Encodes transaction inputs into 192-dimensional bipolar feature vectors:
- 11 numeric fields x 16 thresholds = 176 bipolar threshold features
- 16 one-hot bipolar pair bits
"""

import re
from typing import Any, Dict, List, Optional, Tuple

# --- Token and pair tables (frozen) ---

TOKENS = [
    "0x0000000000000000000000000000000000000001",
    "0x0000000000000000000000000000000000000002",
    "0x0000000000000000000000000000000000000003",
    "0x0000000000000000000000000000000000000004",
    "0x0000000000000000000000000000000000000005",
    "0x0000000000000000000000000000000000000006",
    "0x0000000000000000000000000000000000000007",
    "0x0000000000000000000000000000000000000008",
]

# Pair category order: explicit token-table identifiers
PAIR_CATEGORIES: List[Tuple[int, int]] = [
    (0, 1), (0, 2), (0, 3), (0, 4), (0, 5), (0, 6), (0, 7),
    (1, 2), (1, 3), (1, 4), (1, 5), (1, 6), (1, 7),
    (2, 3), (2, 4), (2, 5),
]

# Build lookup from frozenset of normalized addresses to category index
_PAIR_LOOKUP: Dict[frozenset, int] = {}
for _idx, (_a, _b) in enumerate(PAIR_CATEGORIES):
    _PAIR_LOOKUP[frozenset((TOKENS[_a].lower(), TOKENS[_b].lower()))] = _idx

ELEVATED_CATEGORIES = frozenset({2, 5, 9, 12, 14, 15})

# Encoder thresholds: 2**k for k=0..15
ENCODER_THRESHOLDS = [2**k for k in range(16)]

NUMERIC_FIELDS = [
    "account_age_days",
    "tx_amount_usd",
    "historical_avg_usd",
    "tx_count_24h",
    "tx_count_30d",
    "historical_total_usd_24h",
    "balance_usd_before",
    "unique_recipients_30d",
    "recipient_age_days",
    "prior_pair_count_30d",
    "minutes_since_last_tx",
]

REQUIRED_FIELDS = set(NUMERIC_FIELDS) | {"token_in", "token_out"}

_ADDRESS_RE = re.compile(r"^0[xX][0-9a-fA-F]{40}$")


def _make_defer(reason_codes: List[str], model_id: str = "") -> Dict[str, Any]:
    """Create a defer response."""
    return {
        "status": "defer",
        "risk_score": None,
        "risk_probability": None,
        "confidence": None,
        "reason_codes": reason_codes,
        "model_id": model_id,
        "data_scope": "synthetic_only",
    }


def validate_input(data: Dict[str, Any]) -> Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]:
    """Validate transaction input.

    Returns (validated_data, None) on success, or (None, defer_response) on failure.
    """
    if not isinstance(data, dict):
        return None, _make_defer(["invalid_input_type"])

    # Check for unknown keys
    known_keys = REQUIRED_FIELDS
    unknown = set(data.keys()) - known_keys
    if unknown:
        return None, _make_defer(["unknown_keys"])

    # Check all required fields present
    missing = known_keys - set(data.keys())
    if missing:
        return None, _make_defer(["missing_fields"])

    # Validate numeric fields
    for field in NUMERIC_FIELDS:
        v = data[field]
        # Must be true integer, not bool, float, string, or None
        if not isinstance(v, int) or isinstance(v, bool):
            return None, _make_defer(["invalid_field_type"])
        if v < 0 or v > 65535:
            return None, _make_defer(["out_of_domain"])

    # Validate addresses
    for addr_field in ("token_in", "token_out"):
        addr = data[addr_field]
        if not isinstance(addr, str):
            return None, _make_defer(["invalid_address_type"])
        if not _ADDRESS_RE.match(addr):
            return None, _make_defer(["invalid_address_format"])

    # Normalize addresses
    token_in = data["token_in"].lower()
    token_out = data["token_out"].lower()

    # Identical tokens are invalid
    if token_in == token_out:
        return None, _make_defer(["identical_tokens"])

    # Consistency checks
    tc30 = data["tx_count_30d"]
    tc24 = data["tx_count_24h"]
    ur30 = data["unique_recipients_30d"]
    pp30 = data["prior_pair_count_30d"]

    if tc24 > tc30:
        return None, _make_defer(["inconsistent_counts"])
    if ur30 > tc30:
        return None, _make_defer(["inconsistent_counts"])
    if pp30 > tc30:
        return None, _make_defer(["inconsistent_counts"])

    if tc30 == 0:
        if data["historical_avg_usd"] != 0:
            return None, _make_defer(["inconsistent_zero_history"])
        if tc24 != 0:
            return None, _make_defer(["inconsistent_zero_history"])
        if data["historical_total_usd_24h"] != 0:
            return None, _make_defer(["inconsistent_zero_history"])
        if ur30 != 0:
            return None, _make_defer(["inconsistent_zero_history"])
        if pp30 != 0:
            return None, _make_defer(["inconsistent_zero_history"])

    validated = dict(data)
    validated["token_in"] = token_in
    validated["token_out"] = token_out
    return validated, None


def resolve_pair(token_in: str, token_out: str) -> Optional[int]:
    """Resolve a token pair to its category index, or None if unknown.

    Uses unordered equality against the frozen table.
    Swapping tokens preserves features.
    """
    pair_key = frozenset((token_in.lower(), token_out.lower()))
    return _PAIR_LOOKUP.get(pair_key)


def encode_numeric(value: int) -> List[int]:
    """Encode a single numeric value into 16 bipolar threshold features.

    A reached threshold encodes +1; otherwise -1.
    Thresholds are 2**k for k=0..15.
    """
    result = []
    for thresh in ENCODER_THRESHOLDS:
        result.append(1 if value >= thresh else -1)
    return result


def encode_features(data: Dict[str, Any], pair_category: int) -> List[int]:
    """Encode validated input into 192-dimensional bipolar feature vector.

    176 threshold features (11 fields x 16) + 16 one-hot pair bits.
    """
    features = []
    for field in NUMERIC_FIELDS:
        features.extend(encode_numeric(data[field]))

    # 16 one-hot bipolar pair bits
    for i in range(16):
        features.append(1 if i == pair_category else -1)

    assert len(features) == 192
    return features


def bucket(value: int) -> int:
    """B(v) = count of thresholds 1,2,4,...,32768 that v reaches."""
    count = 0
    for k in range(16):
        if value >= (1 << k):
            count += 1
    return count
