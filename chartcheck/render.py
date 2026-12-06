"""Render a spec to PNG with matplotlib and read the drawn numbers back out of the
figure's own artists so the picture can be verified against the key."""
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

DISTINCT = ["#3B82F6", "#F97316", "#10B981", "#A855F7", "#EF4444", "#EAB308",
            "#06B6D4", "#EC4899", "#84CC16", "#6366F1", "#14B8A6", "#F43F5E"]


def _blend(c1, c2, t):
    a = [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(c2[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(round(a[k] + (b[k] - a[k]) * t) for k in range(3))


def shades(n, c1="#A8C8FF", c2="#1E3FA8"):
    return [_blend(c1, c2, i / max(1, n - 1)) for i in range(n)]


def render(spec, path, _fault=None):
    """_fault is a test hook used by the mutation suite to simulate a buggy renderer."""
    ct, k = spec["chart_type"], spec["knobs"]
    labels = list(spec["labels"])
    series = [dict(name=s["name"], values=list(s["values"])) for s in spec["series"]]
    if _fault == "reverse_labels":
        labels = labels[::-1]
    elif _fault == "sorted_values" and len(series) == 1:
        series[0]["values"] = sorted(series[0]["values"])
    elif _fault == "wrong_value" and len(series) == 1:
        series[0]["values"][0] += 17

    fig, ax = plt.subplots(figsize=(9, 5.6), dpi=100)
    fig.patch.set_facecolor("white")
    ax.set_title(spec["title"], fontsize=14, fontweight="bold", pad=14)
    n = len(labels)
    x = list(range(n))
    extracted = None
    rot = 45 if k["rotate_labels"] else 0
    ha = "right" if rot else "center"
    ax_cfg = spec["axis"]

    def style_axes():
        ax.set_xticks(x)
        ax.set_xticklabels(labels, rotation=rot, ha=ha, fontsize=10)
        ax.set_ylim(ax_cfg["min"], ax_cfg["max"])
        ax.set_yticks(range(ax_cfg["min"], ax_cfg["max"] + 1, ax_cfg["step"]))
        ax.set_ylabel(spec["unit"], fontsize=11)
        for side in ("top", "right"):
            ax.spines[side].set_visible(False)
        if k["gridlines"]:
            ax.grid(axis="y", alpha=0.3)
            ax.set_axisbelow(True)

    if ct == "bar":
        vals = series[0]["values"]
        colors = shades(n) if k["similar_colors"] else ["#3B82F6"] * n
        bars = ax.bar(x, vals, color=colors, width=0.62)
        style_axes()
        if k["value_labels"]:
            for b_, v in zip(bars, vals):
                ax.text(b_.get_x() + b_.get_width() / 2, v + ax_cfg["step"] * 0.15, str(v), ha="center", fontsize=10)
        extracted = dict(labels=[t.get_text() for t in ax.get_xticklabels()],
                         series=[dict(name=series[0]["name"], values=[round(p.get_height()) for p in ax.patches])])
    elif ct == "line":
        vals = series[0]["values"]
        (line,) = ax.plot(x, vals, marker="o", color="#F97316", linewidth=2.4, markersize=7)
        style_axes()
        if k["value_labels"]:
            for xi, v in zip(x, vals):
                ax.text(xi, v + ax_cfg["step"] * 0.25, str(v), ha="center", fontsize=10)
        extracted = dict(labels=[t.get_text() for t in ax.get_xticklabels()],
                         series=[dict(name=series[0]["name"], values=[round(v) for v in line.get_ydata()])])
    elif ct == "stacked":
        cols = shades(len(series), "#B7D3FF", "#1B3A9C") if k["similar_colors"] else DISTINCT[:len(series)]
        bottoms = [0] * n
        for si, s in enumerate(series):
            ax.bar(x, s["values"], bottom=bottoms, color=cols[si], width=0.62, label=s["name"])
            if k["value_labels"]:
                for xi, v, b0 in zip(x, s["values"], bottoms):
                    ax.text(xi, b0 + v / 2, str(v), ha="center", va="center", fontsize=9, color="white")
            bottoms = [b0 + v for b0, v in zip(bottoms, s["values"])]
        style_axes()
        ax.legend(frameon=False, ncol=len(series), loc="upper center", bbox_to_anchor=(0.5, -0.18 if rot else -0.1))
        ex_series = []
        for cont in ax.containers:
            ex_series.append(dict(name=cont.get_label(), values=[round(p.get_height()) for p in cont.patches]))
        extracted = dict(labels=[t.get_text() for t in ax.get_xticklabels()], series=ex_series)
    elif ct == "pie":
        vals = series[0]["values"]
        total = sum(vals)
        cols = shades(n, "#BFD7FF", "#1E3FA8") if k["similar_colors"] else DISTINCT[:n]
        if k["similar_colors"]:
            wedges, _ = ax.pie(vals, colors=cols, startangle=90, counterclock=False, labeldistance=None,
                               wedgeprops=dict(edgecolor="white", linewidth=1.2))
            for w, lab in zip(wedges, labels):
                w.set_label(lab)
            ax.legend(wedges, labels, loc="center left", bbox_to_anchor=(1.0, 0.5), frameon=False)
        else:
            pct = (lambda p: "%.0f%%" % p) if k["value_labels"] else None
            res = ax.pie(vals, colors=cols, startangle=90, counterclock=False, labels=labels, autopct=pct,
                         wedgeprops=dict(edgecolor="white", linewidth=1.2), textprops=dict(fontsize=10))
            wedges = res[0]
            for w, lab in zip(wedges, labels):
                w.set_label(lab)
        ax.axis("equal")
        extracted = dict(labels=[w.get_label() for w in wedges],
                         series=[dict(name=series[0]["name"],
                                      values=[round((w.theta2 - w.theta1) % 360 / 360 * total) for w in wedges])])
        # a full-circle wedge would read 0 after the modulo; guard for n == 1 (never produced)
    fig.tight_layout()
    fig.savefig(path, dpi=100, facecolor="white")
    plt.close(fig)
    return extracted
