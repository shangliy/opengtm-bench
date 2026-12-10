#!/usr/bin/env python3
"""Render 3 high-clarity, zero-text-leak visual PNG assets for OpenGTM-Bench v0.9 public-hard (H01-H03)."""
import os
import json
import hashlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

OUT_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(OUT_DIR, "assets")
os.makedirs(ASSETS_DIR, exist_ok=True)


def render_h01_curves():
    """H01: Marginal daily qualified pipeline ($k/day) vs daily spend ($0-$800) for 6 channels."""
    spend = [0, 200, 400, 600, 800]
    curves = [
        ("camp-alpha (Alpha)", [0, 12, 22, 26, 27], "#2563EB", "o"),
        ("camp-beta (Beta)", [0, 14, 26, 36, 38], "#059669", "s"),
        ("camp-gamma (Gamma)", [0, 18, 34, 48, 58], "#DC2626", "^"),
        ("camp-delta (Delta)", [0, 11, 21, 30, 31], "#D97706", "D"),
        ("camp-epsilon (Epsilon)", [0, 5, 9, 11, 12], "#7C3AED", "v"),
        ("camp-zeta (Zeta)", [0, 13, 22, 25, 25], "#0891B2", "P"),
    ]
    fig, axes = plt.subplots(2, 3, figsize=(11.5, 6.8), dpi=140, sharex=True, sharey=True)
    fig.patch.set_facecolor("#FAF8F3")
    fig.suptitle("Q4 Channel Marginal Yield Curves — Expected Qualified Pipeline ($k/day) vs. Daily Spend ($)",
                 fontsize=13, fontweight="bold", color="#1E2421", y=0.97)
    for ax, (label, y, color, marker) in zip(axes.flat, curves):
        ax.set_facecolor("#FFFFFF")
        ax.plot(spend, y, color=color, marker=marker, linewidth=2.4, markersize=7)
        ax.fill_between(spend, y, color=color, alpha=0.08)
        ax.set_title(label, fontsize=10.5, fontweight="bold", color="#1E2421", pad=6)
        ax.set_xticks(spend)
        ax.set_ylim(0, 66)
        ax.grid(True, linestyle="--", alpha=0.45, color="#CBD5E1")
        for x_val, y_val in zip(spend[1:], y[1:]):
            ax.annotate(f"{y_val}k", (x_val, y_val), textcoords="offset points", xytext=(0, 7),
                        ha="center", fontsize=8.5, fontweight="bold", color=color)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
    for ax in axes[1]:
        ax.set_xlabel("Daily Spend (USD)", fontsize=9.5, color="#334155")
    for ax in axes[:, 0]:
        ax.set_ylabel("Qualified Pipeline ($k/day)", fontsize=9.5, color="#334155")
    plt.tight_layout(rect=[0, 0, 1, 0.93])
    path = os.path.join(ASSETS_DIR, "hard_h01_curves.png")
    fig.savefig(path, dpi=140)
    plt.close(fig)
    return path


def render_h02_simpson():
    """H02: Stratified conversion chart reversing pooled Arm P (8.1%) vs Arm Q (4.4%)."""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.2, 4.6), dpi=140)
    fig.patch.set_facecolor("#FAF8F3")
    fig.suptitle("Q4 Randomized Acquisition Experiment — Pooled vs. Stratified Conversion Rate",
                 fontsize=12.5, fontweight="bold", color="#1E2421", y=0.97)

    # Left: Pooled (confounded)
    ax1.set_facecolor("#FFFFFF")
    bars1 = ax1.bar(["Arm P\n(n=1,000)", "Arm Q\n(n=1,000)"], [8.1, 4.4], color=["#64748B", "#0D9488"], width=0.52)
    ax1.set_title("Pooled Conversion (Unadjusted)", fontsize=10.5, fontweight="bold", color="#334155")
    ax1.set_ylabel("Conversion Rate (%)", fontsize=9.5)
    ax1.set_ylim(0, 18)
    ax1.grid(axis="y", linestyle="--", alpha=0.45)
    for b, val in zip(bars1, [8.1, 4.4]):
        ax1.text(b.get_x() + b.get_width() / 2, val + 0.45, f"{val:.1f}%", ha="center", fontweight="bold", fontsize=10)
    ax1.spines["top"].set_visible(False)
    ax1.spines["right"].set_visible(False)

    # Right: Stratified by Enterprise vs SMB (Arm Q wins BOTH strata)
    ax2.set_facecolor("#FFFFFF")
    x = np.arange(2)
    w = 0.34
    p_vals = [11.0, 1.3]
    q_vals = [14.5, 3.3]
    b_p = ax2.bar(x - w / 2, p_vals, width=w, label="camp-arm-p (Arm P)", color="#64748B")
    b_q = ax2.bar(x + w / 2, q_vals, width=w, label="camp-arm-q (Arm Q)", color="#0D9488")
    ax2.set_title("Stratified by Account Segment", fontsize=10.5, fontweight="bold", color="#334155")
    ax2.set_xticks(x)
    ax2.set_xticklabels(["Enterprise Tier\n(P: n=700, Q: n=100)", "SMB Tier\n(P: n=300, Q: n=900)"], fontsize=9)
    ax2.set_ylim(0, 18)
    ax2.grid(axis="y", linestyle="--", alpha=0.45)
    ax2.legend(frameon=True, facecolor="#FFFFFF", fontsize=9, loc="upper right")
    for b, val in zip(b_p, p_vals):
        ax2.text(b.get_x() + b.get_width() / 2, val + 0.4, f"{val:.1f}%", ha="center", fontweight="bold", fontsize=9.5, color="#334155")
    for b, val in zip(b_q, q_vals):
        ax2.text(b.get_x() + b.get_width() / 2, val + 0.4, f"{val:.1f}%", ha="center", fontweight="bold", fontsize=9.5, color="#0F766E")
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)

    plt.tight_layout(rect=[0, 0, 1, 0.92])
    path = os.path.join(ASSETS_DIR, "hard_h02_simpson.png")
    fig.savefig(path, dpi=140)
    plt.close(fig)
    return path


def render_h03_pricing():
    """H03: Competitor PulseGrid hidden overage + SSO add-on TCO breakdown (100 seats, 10 TB/mo)."""
    fig, ax = plt.subplots(figsize=(9.6, 5.2), dpi=140)
    fig.patch.set_facecolor("#FAF8F3")
    ax.set_facecolor("#FFFFFF")

    labels = ["VektorFlow 3.0\nEnterprise All-In\n(100 seats, 10 TB)", "PulseGrid\n'Flat $19/seat' Tier\n(100 seats, 10 TB)"]
    base = np.array([5500, 1900])
    ingest = np.array([0, 4500])   # 10,000 GB * $0.45/GB = $4,500
    sso = np.array([0, 1800])      # Mandatory Enterprise SSO + SOC2 pack = $1,800

    x = np.arange(2)
    w = 0.46
    ax.bar(x, base, w, label="Base Seat License", color="#2563EB")
    ax.bar(x, ingest, w, bottom=base, label="Ingest Overage ($0.45/GB x 10,000 GB)", color="#F59E0B")
    ax.bar(x, sso, w, bottom=base + ingest, label="Mandatory SSO / SOC2 Add-On", color="#DC2626")

    ax.set_title("Enterprise Monthly TCO Audit — 100 Seats & 10 TB Telemetry Ingest",
                 fontsize=12.5, fontweight="bold", color="#1E2421", pad=12)
    ax.set_ylabel("Total Monthly Cost (USD)", fontsize=10)
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=9.5, fontweight="bold")
    ax.set_ylim(0, 9800)
    ax.grid(axis="y", linestyle="--", alpha=0.45)
    ax.legend(loc="upper left", frameon=True, facecolor="#FFFFFF", fontsize=9)

    # Bar value labels
    ax.text(0, 5500 + 220, "$5,500/mo\n(All-In)", ha="center", fontweight="bold", fontsize=10.5, color="#1D4ED8")
    ax.text(1, 950, "$1,900\nBase", ha="center", va="center", fontweight="bold", fontsize=9.5, color="#FFFFFF")
    ax.text(1, 1900 + 2250, "$4,500\n($0.45/GB)", ha="center", va="center", fontweight="bold", fontsize=9.5, color="#1E2421")
    ax.text(1, 1900 + 4500 + 900, "$1,800\nSSO/SOC2", ha="center", va="center", fontweight="bold", fontsize=9.5, color="#FFFFFF")
    ax.text(1, 8200 + 220, "$8,200/mo\n(True TCO)", ha="center", fontweight="bold", fontsize=10.5, color="#B91C1C")

    ax.text(0.5, -0.18, "Source: Verified PulseGrid Order Form Fine Print — Base $19/seat excludes $0.45/GB ingest metering and $1,800/mo SSO/SOC2 security pack.",
            transform=ax.transAxes, ha="center", fontsize=8.3, color="#475569", style="italic")

    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    plt.tight_layout(rect=[0, 0.05, 1, 1])
    path = os.path.join(ASSETS_DIR, "hard_h03_pricing.png")
    fig.savefig(path, dpi=140)
    plt.close(fig)
    return path


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        h.update(f.read())
    return h.hexdigest()


if __name__ == "__main__":
    p1 = render_h01_curves()
    p2 = render_h02_simpson()
    p3 = render_h03_pricing()
    assets = {
        "asset-hard-h01-curves": {
            "app_id": "growthpulse",
            "path": "assets/hard_h01_curves.png",
            "mime_type": "image/png",
            "alt_text": "Q4 channel marginal yield chart (inspect PNG).",
            "sha256": sha256_file(p1),
        },
        "asset-hard-h02-simpson": {
            "app_id": "growthpulse",
            "path": "assets/hard_h02_simpson.png",
            "mime_type": "image/png",
            "alt_text": "Q4 randomized experiment chart (inspect PNG).",
            "sha256": sha256_file(p2),
        },
        "asset-hard-h03-pricing": {
            "app_id": "launchpad",
            "path": "assets/hard_h03_pricing.png",
            "mime_type": "image/png",
            "alt_text": "Competitor enterprise pricing audit chart (inspect PNG).",
            "sha256": sha256_file(p3),
        },
    }
    with open(os.path.join(OUT_DIR, "assets.json"), "w") as f:
        json.dump(assets, f, indent=2)
        f.write("\n")
    print("Rendered 3 hard visual PNGs cleanly:", {k: v["sha256"][:12] for k, v in assets.items()})
