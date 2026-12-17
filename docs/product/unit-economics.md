# Unit Economics & Built-In Growth Loop

## Pricing & Target ARPU (Kazakhstan Creator Tiers)
- **Start:** 0 ₸/mo (acquisition wedge)
- **Pro:** 4,900 ₸/mo (~\$9.80 USD) — target paid tier
- **Studio:** 14,900 ₸/mo (~\$29.80 USD)
- **Blended Paid ARPU (80% Pro / 20% Studio):** \$13.80/mo

## Cost per Active Creator (Monthly USD)
| Scale | Infra + DB (AWS EKS/RDS) | Gemini AI Bio API (~10 calls/mo) | Telegram & Payment Webhooks | Total Cost / Active Creator | Gross Margin (at \$13.80 ARPU) |
|---:|---:|---:|---:|---:|---:|
| 1,000 creators | \$0.16 | \$0.01 | \$0.00 | **\$0.17** | **98.8%** |
| 10,000 creators | \$0.05 | \$0.01 | \$0.00 | **\$0.06** | **99.6%** |
| 100,000 creators | \$0.02 | \$0.01 | \$0.00 | **\$0.03** | **99.8%** |

## Built-In Growth Loop
Every public creator page (`/@:slug` rendered in `src/views.ts`) embeds a referral footer linking to `/?ref=<slug>`, turning visitor traffic into new creator signups at zero paid CAC.
