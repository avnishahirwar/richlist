# India Top 100 — Education source audit

**Research date:** 30 December 2026  
**Purpose:** Record verifiable, person-specific education claims before adding them to published profile data. This research note is additive and does not change profile data, rankings, wealth figures, images, or production pages.

## Candidate education updates

| Forbes India 2026 rank | Profile slug | Candidate record | Evidence source | Evidence strength / editorial note |
|---:|---|---|---|---|
| 27 | `vivek-chaand-sehgal` | Graduate in Commerce; institution and graduation year not stated | [PKC Group — Board of Directors](https://www.pkcgroup.com/about-pkc-group/management/board-of-directors.html) | Official group board biography. Record only the stated qualification; do not infer the college or year. |
| 29 | `hasmukh-chudgar` | Graduated from L. M. College of Pharmacy, batch of 1954 | [L. M. College of Pharmacy — alumni interview (8 Feb 2018)](https://lmcollege.wordpress.com/2018/02/08/2079/) | Direct alumni interview hosted by the college. The article says he graduated from the college; it does not name a degree title, so do not invent B.Pharm. |
| 35 | `venu-srinivasan` | Engineering degree from College of Engineering, Chennai; Master's in Management from Purdue University | [Reserve Bank of India — Central Board Directors profile](https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=4154) | Official RBI profile. This addition is already present in pending PR #179; reconcile there rather than duplicate it. |
| 39 | `mangal-prabhat-lodha` | B.Com (1975) and LL.B. (1978), Jodhpur University | [Mangal Prabhat Lodha — personal biography](https://www.mangalprabhatlodha.com/about-mp-lodha.php); corroborating [Myneta affidavit transcription](https://myneta.info/Maharashtra2024/candidate.php?candidate_id=562) | First-party biography supplies both years and institution; election affidavit transcription corroborates. |
| 44 | `renuka-jagtiani` | Bachelor's degree in Arts, University of Mumbai | [Retail Leaders Circle Global Forum — speaker biography](https://rlcglobalforum.com/speaker/renuka-jagtiani/) | Institutional event-speaker biography. No graduation year stated. |
| 50 | `benu-gopal-bangur` | B.Com (Honours), Calcutta University | [Shree Cement — About Us / Chairman Emeritus biography](https://www.shreecement.com/about-us) | Official company biography. |
| 57 | `vikas-oberoi` | Owner's/President's Management Program, Harvard Business School | [Oberoi Realty FY2023–24 Annual Report / AGM notice](https://nsearchives.nseindia.com/corporate/OBEROIRLTY_06062024191347_AGMCovering.pdf#page=288) | Listed-company filing. This is a management programme, not a degree. Keep separate from lower-confidence third-party descriptions of his university education. |
| 58 | `baba-kalyani` | B.E. (Hons.) in Mechanical Engineering, BITS Pilani; M.S., Massachusetts Institute of Technology | [Bharat Forge — Baba Kalyani profile](https://www.bharatforge.com/company/baba-kalyani) | Official company profile; strong first-party evidence. |
| 74 | `karsanbhai-patel` | Bachelor of Science in Chemistry | [Nirma Limited — Board of Directors](https://nirma.co.in/boardofdirectors/) | Official company board biography. Institution and year are not stated; do not fill them from inference. |
| 98 | `satish-mehta` | Postgraduate in Chemistry, Pune University; PGDM, IIM Ahmedabad | [Emcure — Satish Ramanlal Mehta biography](https://www.emcure.com/team-member/satish-ramanlal-mehta/) | Official company biography. A separate publisher profile labels the Pune qualification as a master's degree, but this audit retains the more conservative company wording. |
| 100 | `mahima-datla` | Degree in Business Administration, Webster University, London; International Executive Programme in Business Finance, London School of Economics | [Gavi — Board member biography](https://www.gavi.org/governance/gavi-board/members/mahima-datla) | Institutional board biography. The business degree title is not expanded to BBA in the Gavi wording; preserve its wording unless a primary record confirms the exact credential. |

## Other researched records already proposed in open PRs

To prevent duplicate additions, these have deliberately not been repeated in the candidate list above:

- `satyanarayan-nuwal`: Government of India Padma Award citation states that he completed matriculation in 1967. Proposed in PR #179.
- `rekha-jhunjhunwala`, `ma-yusuff-ali`, `joy-alukkas`, `b-partha-saradhi-reddy`, `ajay-piramal`, `yusuf-hamied`, `nirmal-minda`, `ranjan-pai`, `prathap-reddy`, `sanjiv-goenka`, and `glenn-saldanha`: education additions already exist in pending PR #178.
- `anand-mahindra`, `sanjeev-agrawal`, and `venu-srinivasan` also have additions in pending PR #179.

## Editorial and integration rules

1. Keep each education fact attached only to the named individual. Do not assign one family member's education to a joint/family rich-list row.
2. Keep the exact wording supported by the source. A pharmacy graduate is not automatically a B.Pharm graduate; a management programme is not a degree; a broad “business administration degree” should not be silently rewritten as BBA.
3. Where no year, institution, discipline, or degree title is stated, leave it undisclosed rather than infer it.
4. Add a source reference to the profile's `sources` register and retain the person-specific `education[].source_url`.
5. Do not use copyrighted profile photographs from Forbes or other publishers as local assets without a documented licence or permission.
6. This branch is a research note only. It does not update `data/billionaires.json`, profile HTML, ranking calculations, or production deployment.

## Open integration blockers

Several active PRs already modify `data/billionaires.json` and share stale bases. Avoid merging a second data-file branch until those changes have been reconciled and the current full validation suite passes. The research findings above can be transferred into the profile dataset in a single reviewed integration pass after that reconciliation.
