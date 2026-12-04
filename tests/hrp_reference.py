"""Generate HRP fixtures with PyPortfolioOpt 1.5.6, pandas 2.2.3,
numpy 1.26.4 and scipy 1.13.1; no fees are applied to returns.
"""
import json
from itertools import permutations

import numpy
import pandas
import pypfopt
import scipy
from pypfopt import HRPOpt

assert (pypfopt.__version__, pandas.__version__, numpy.__version__, scipy.__version__) == (
    "1.5.6", "2.2.3", "1.26.4", "1.13.1"
)

cases = {
    "multi": {
        "A": [0.01, -0.02, 0.03, 0.015, -0.01, 0.005, 0.025, -0.015],
        "B": [0.02, -0.01, 0.025, 0.01, -0.02, 0.012, 0.018, -0.008],
        "C": [-0.015, 0.02, 0.005, -0.01, 0.025, 0.008, -0.005, 0.012],
        "D": [0.005, 0.01, -0.02, 0.025, 0.01, -0.015, 0.008, 0.02],
    },
    "ties": {
        "A": [0.01, -0.01, 0.01, -0.01],
        "B": [0.02, 0.02, -0.02, -0.02],
        "C": [0.03, -0.03, -0.03, 0.03],
    },
    "five_asset_tie": {
        "A": [2, 1, -2, -2, 1, 2, -2, -1],
        "B": [-2, 1, -1, 0, 0, 0, 0, 2],
        "C": [-2, -1, -1, 1, 0, 1, 0, 2],
        "D": [0, -2, -1, 0, 1, -1, -2, 0],
        "E": [-2, -2, -2, -1, 0, 1, -2, 0],
    },
}
cases["five_asset_tie"] = {
    name: [value / 8 for value in values]
    for name, values in cases["five_asset_tie"].items()
}
ordered = {
    "A": [0.01, -0.01, 0.01, -0.01, 0.01, -0.01, 0.01, -0.01],
    "B": [0.02, 0.02, -0.02, -0.02, 0.02, 0.02, -0.02, -0.02],
    "C": [0.03, 0.03, 0.03, 0.03, -0.03, -0.03, -0.03, -0.03],
    "D": [0.04, -0.04, -0.04, 0.04, 0.04, -0.04, -0.04, 0.04],
}
near = {name: values.copy() for name, values in ordered.items()}
near["B"][0] += 0.000000001
for label, data in (("permutation", ordered), ("near", near), ("multi_order", cases["multi"])):
    for order in permutations(data):
        cases[f"{label}_{''.join(order)}"] = {name: data[name] for name in order}
five_near = {name: values.copy() for name, values in cases["five_asset_tie"].items()}
five_near["B"][0] -= 0.0000001
for label, data in (("five_order", cases["five_asset_tie"]), ("five_near", five_near)):
    for order in ("ABCDE", "EDCBA", "CBAED", "BDEAC"):
        cases[f"{label}_{order}"] = {name: data[name] for name in order}
print(json.dumps({name: {"returns": values, "weights": HRPOpt(pandas.DataFrame(values)).optimize()}
                  for name, values in cases.items()}, indent=2))
