# ChartCheck evaluation report

## oracle - 100.0% over 180 questions

**Difficulty**

| slice | correct | total | accuracy |
|---|---|---|---|
| easy | 60 | 60 | 100% |
| hard | 60 | 60 | 100% |
| medium | 60 | 60 | 100% |

**Chart type**

| slice | correct | total | accuracy |
|---|---|---|---|
| bar | 45 | 45 | 100% |
| line | 45 | 45 | 100% |
| pie | 45 | 45 | 100% |
| stacked | 45 | 45 | 100% |

**Question type**

| slice | correct | total | accuracy |
|---|---|---|---|
| compare | 27 | 27 | 100% |
| max | 27 | 27 | 100% |
| min | 27 | 27 | 100% |
| second | 18 | 18 | 100% |
| segment_max | 9 | 9 | 100% |
| segment_value | 9 | 9 | 100% |
| share | 9 | 9 | 100% |
| total_compare | 9 | 9 | 100% |
| total_max | 9 | 9 | 100% |
| total_min | 9 | 9 | 100% |
| trend | 9 | 9 | 100% |
| value | 18 | 18 | 100% |

**Axis**

| slice | correct | total | accuracy |
|---|---|---|---|
| truncated axis | 30 | 30 | 100% |
| zero-based axis | 60 | 60 | 100% |

**Value labels**

| slice | correct | total | accuracy |
|---|---|---|---|
| no value labels | 120 | 120 | 100% |
| value labels shown | 60 | 60 | 100% |

**Colours**

| slice | correct | total | accuracy |
|---|---|---|---|
| distinct colours | 120 | 120 | 100% |
| similar colours | 60 | 60 | 100% |

Weakest slices: chart = bar (45/45); chart = line (45/45); chart = pie (45/45); chart = stacked (45/45)

## prior - 23.3% over 180 questions

**Difficulty**

| slice | correct | total | accuracy |
|---|---|---|---|
| easy | 18 | 60 | 30% |
| hard | 11 | 60 | 18% |
| medium | 13 | 60 | 22% |

**Chart type**

| slice | correct | total | accuracy |
|---|---|---|---|
| bar | 10 | 45 | 22% |
| line | 11 | 45 | 24% |
| pie | 10 | 45 | 22% |
| stacked | 11 | 45 | 24% |

**Question type**

| slice | correct | total | accuracy |
|---|---|---|---|
| compare | 16 | 27 | 59% |
| max | 3 | 27 | 11% |
| min | 3 | 27 | 11% |
| second | 5 | 18 | 28% |
| segment_max | 2 | 9 | 22% |
| segment_value | 0 | 9 | 0% |
| share | 0 | 9 | 0% |
| total_compare | 7 | 9 | 78% |
| total_max | 2 | 9 | 22% |
| total_min | 0 | 9 | 0% |
| trend | 0 | 9 | 0% |
| value | 4 | 18 | 22% |

**Axis**

| slice | correct | total | accuracy |
|---|---|---|---|
| truncated axis | 6 | 30 | 20% |
| zero-based axis | 15 | 60 | 25% |

**Value labels**

| slice | correct | total | accuracy |
|---|---|---|---|
| no value labels | 24 | 120 | 20% |
| value labels shown | 18 | 60 | 30% |

**Colours**

| slice | correct | total | accuracy |
|---|---|---|---|
| distinct colours | 31 | 120 | 26% |
| similar colours | 11 | 60 | 18% |

Weakest slices: qtype = segment_value (0/9); qtype = share (0/9); qtype = total_min (0/9); qtype = trend (0/9)

## random - 25.6% over 180 questions

**Difficulty**

| slice | correct | total | accuracy |
|---|---|---|---|
| easy | 13 | 60 | 22% |
| hard | 16 | 60 | 27% |
| medium | 17 | 60 | 28% |

**Chart type**

| slice | correct | total | accuracy |
|---|---|---|---|
| bar | 16 | 45 | 36% |
| line | 13 | 45 | 29% |
| pie | 9 | 45 | 20% |
| stacked | 8 | 45 | 18% |

**Question type**

| slice | correct | total | accuracy |
|---|---|---|---|
| compare | 15 | 27 | 56% |
| max | 9 | 27 | 33% |
| min | 3 | 27 | 11% |
| second | 3 | 18 | 17% |
| segment_max | 4 | 9 | 44% |
| segment_value | 0 | 9 | 0% |
| share | 1 | 9 | 11% |
| total_compare | 4 | 9 | 44% |
| total_max | 0 | 9 | 0% |
| total_min | 0 | 9 | 0% |
| trend | 4 | 9 | 44% |
| value | 3 | 18 | 17% |

**Axis**

| slice | correct | total | accuracy |
|---|---|---|---|
| truncated axis | 8 | 30 | 27% |
| zero-based axis | 21 | 60 | 35% |

**Value labels**

| slice | correct | total | accuracy |
|---|---|---|---|
| no value labels | 33 | 120 | 28% |
| value labels shown | 13 | 60 | 22% |

**Colours**

| slice | correct | total | accuracy |
|---|---|---|---|
| distinct colours | 30 | 120 | 25% |
| similar colours | 16 | 60 | 27% |

Weakest slices: qtype = segment_value (0/9); qtype = total_max (0/9); qtype = total_min (0/9); qtype = min (3/27)

## Mutation testing

Score: 1422/1422 (100.0%)

| category | mutant | expected | as expected |
|---|---|---|---|
| A answer mutants | bool:both_words | rejected | 36/36 |
| A answer mutants | bool:caps_with_dot | accepted | 36/36 |
| A answer mutants | bool:flipped | rejected | 36/36 |
| A answer mutants | label:empty | rejected | 108/108 |
| A answer mutants | label:hedge_all_options | rejected | 108/108 |
| A answer mutants | label:neighbour_label | rejected | 108/108 |
| A answer mutants | label:no_marker_sentence | accepted | 108/108 |
| A answer mutants | label:other_label | rejected | 108/108 |
| A answer mutants | label:uppercase_variant | accepted | 108/108 |
| A answer mutants | label:verbose_sentence | accepted | 108/108 |
| A answer mutants | number:decimal_form | accepted | 36/36 |
| A answer mutants | number:exact_tolerance_edge_minus | accepted | 36/36 |
| A answer mutants | number:exact_tolerance_edge_plus | accepted | 36/36 |
| A answer mutants | number:minus_tol_minus_1 | rejected | 36/36 |
| A answer mutants | number:no_number | rejected | 36/36 |
| A answer mutants | number:plus_tol_plus_1 | rejected | 36/36 |
| A answer mutants | number:times_ten | rejected | 36/36 |
| A answer mutants | number:with_unit_text | accepted | 36/36 |
| B renderer mutants | render:reverse_labels | rejected | 36/36 |
| B renderer mutants | render:sorted_values | rejected | 27/27 |
| B renderer mutants | render:wrong_value | rejected | 27/27 |
| C answer-key mutants | key:corrupted_bool | rejected | 36/36 |
| C answer-key mutants | key:corrupted_label | rejected | 108/108 |
| C answer-key mutants | key:corrupted_number | rejected | 36/36 |
