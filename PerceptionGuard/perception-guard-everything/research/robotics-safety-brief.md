# Robot Safety & Security Evaluation — Research Brief
OpenAI × Cerebras Hackathon, Delhi · compiled 29 Oct 2026 (IST)

## 1. Incidents & near-misses
- **Goseong, South Korea, 7 Nov 2023 (fatal):** a robotics-company worker in his 40s, checking the sensors on a bell-pepper box-palletising robot the night before its test run, was grabbed and crushed against a conveyor. He died of head and chest injuries. Police said it was a simple pick-and-place machine, not AI, and that he had likely walked up holding a box, which triggered it. https://www.nbcnews.com/news/world/robot-crushes-worker-death-south-korea-vegetable-packing-plant-rcna124356 · https://www.bbc.com/news/world-asia-67354709
- **VW Baunatal, Germany, 29 Jun 2015 (fatal):** a 21/22-year-old contractor setting up a stationary robot was crushed against a metal plate. In 2018 prosecutors dropped charges against his colleague after an expert report found the victim had switched the robot to a faster mode himself. https://www.dw.com/en/robot-kills-worker-at-volkswagen-plant-in-germany/a-18556982 · https://www.hna.de/lokales/kreis-kassel/baunatal-ort312516/roboter-unfall-vw-baunatal-gutachten-entlastet-angeklagten-12294560.html
- **Tesla Giga Texas, Austin, 2021:** two robots were disabled for maintenance but a third was left live. Per witnesses, it pinned an engineer and drew blood from his back and arm. Tesla's report logs a hand laceration with zero days lost, and The Verge notes the report may not be the same event. https://www.theverge.com/2023/11/21/23971138/tesla-gigafactory-austin-texas-injury-reports-robot-claw-explosion
- **Ecovacs home robots, DEF CON 32, Aug 2024:** a Bluetooth remote-code-execution flaw (up to ~130 m) gave researchers root access, live camera and mic, Wi-Fi credentials and room maps. Ecovacs first declined to fix it, then issued a patch advisory on 19 Nov 2024. https://techcrunch.com/2024/08/09/ecovacs-home-robots-can-be-hacked-to-spy-on-their-owners-researchers-say/ · https://www.ecovacs.com/global/userhelp/dsa20241119
- **Amazon, 2016–19:** Reveal found serious-injury rates at robotic warehouses were more than 50% higher than at non-robotic ones, linked to faster quotas. https://www.theverge.com/2020/9/29/21493752/amazon-warehouses-robots-higher-injury-rates-report-reveal

**Most alarming verified incident: Goseong 2023.** A worker died in a food-handling setting because the robot's perception had no human-vs-object safeguard, during commissioning, when safety layers are weakest.

## 2. Standards & benchmarks
- **ISO 10218-1/-2:2025** (industrial robots) now require a cybersecurity threat assessment where security affects safety. https://www.iso.org/standard/73934.html
- **EU Machinery Regulation 2023/1230** applies from 20 Jan 2027. Its Annex III requires protection against accidental or intentional corruption of safety software and data. AI safety components with self-evolving behaviour need a notified-body assessment. https://osha.europa.eu/en/legislation/directive/regulation-20231230eu-machinery
- **Benchmarks for AI planners:**
  - SafeAgentBench: 750 tasks, 450 of them hazardous. The best baseline refused only 10% of detailed hazardous tasks. https://arxiv.org/abs/2412.13178
  - DeepMind ASIMOV: semantic-safety benchmark plus "robot constitutions". https://arxiv.org/abs/2503.08663
  - BadRobot (ICLR 2025). https://arxiv.org/abs/2407.20242
  - Alias Robotics RVD, a robot vulnerability database. https://github.com/aliasrobotics/RVD
- **Strongest claim:** SafeAgentBench's best baseline rejects only 10% of explicit hazardous instructions.

## 3. Demonstrated attack vectors
- **LLM jailbreak with physical effect:** Penn's RoboPAIR hit a 100% attack success rate against a Unitree Go2 (GPT-3.5 based), a Clearpath Jackal with a GPT-4o planner, and NVIDIA Dolphins. The authors call it the first jailbreak of a deployed commercial robot (ICRA 2025). https://arxiv.org/abs/2410.13691
- **Wireless / firmware:** UniPwn, a Bluetooth Wi-Fi-setup flaw with hardcoded AES keys, gives root on Unitree G1, H1, Go2 and B2 and can spread robot-to-robot (CVE-2025-60250). https://github.com/Bin4ry/UniPwn · https://nvd.nist.gov/vuln/detail/cve-2025-60250
- **Industrial controllers:** in 2017, Trend Micro and Politecnico di Milano remotely altered an ABB IRB140's control and calibration, producing a 2 mm path deviation. http://documents.trendmicro.com/assets/wp/wp-industrial-robot-security.pdf
- **Middleware (ROS 2 / DDS):** CISA advisory ICSA-21-315-02 covers multiple DDS implementations, including Fast-DDS CVE-2021-38425. https://www.cisa.gov/news-events/ics-advisories/icsa-21-315-02
- **Sensor spoofing:** a LiDAR spoofing attack on Baidu Apollo injected fake obstacles with about 75% success, triggering emergency braking (Cao et al., CCS 2019). https://arxiv.org/abs/1907.06826
- **Strongest claim:** RoboPAIR's 100% jailbreak success on a commercial, physically acting robot.

## 4. OpenAI & Cerebras
- **OpenAI–Cerebras deal:** announced 14 Jan 2026, up to 750 MW of low-latency inference explicitly including "run an AI agent". The SEC-filed agreement is effective 24 Dec 2025, with 250 MW per year through 2028. https://openai.com/index/cerebras-partnership/ · https://www.sec.gov/Archives/edgar/data/2021728/000162828026025762/exhibit1011-sx1.htm
- **Prompt injection:** OpenAI says it "is unlikely to ever be fully 'solved'". Its defence is reinforcement-learning-driven automated red teaming, adversarial training, and confirmation before sensitive actions. https://openai.com/index/hardening-atlas-against-prompt-injection/
- **Preparedness Framework v2 (Apr 2025):** tracks bio/chem, cyber and AI self-improvement. There is **no robotics category**, which is a gap the pitch can fill. https://cdn.openai.com/pdf/18a02b5d-6b67-4cec-ab64-68cdfbddebcd/preparedness-framework-v2.pdf
- **OpenAI robotics:** OpenAI restarted robotics hardware hiring in Jan 2025. Its robotics lead, Caitlin Kalinowski, resigned in Mar 2026 over the Pentagon deal. https://techcrunch.com/2025/01/10/new-openai-job-listings-reveal-its-robotics-plans/ · https://www.reuters.com/business/openai-robotics-head-resigns-after-deal-with-pentagon-2026-03-07/
- **Strongest claim:** OpenAI's own statement that prompt injection is unlikely to be fully solved, while RoboPAIR shows GPT-driven robots can be jailbroken into physical actions.

## 5. Partners & competitors
- **Addverb (Noida, backed by Reliance):** AMRs, sorting robots and storage-and-retrieval systems; Elixis humanoid marketed as "human-safe", with a "two layer safety" design. https://addverb.ai/humanoid-robot-elixis
- **GreyOrange:** warehouse orchestration, India-origin, most staff in Haryana. https://builtin.com/articles/robotics-companies-in-india
- **Ati Robotics (Bengaluru):** Sherpa factory AMRs. https://www.contentcabinet.in/insights/robotics-startups-india
- **Genrobotics (Kerala):** Bandicoot sewer-cleaning robot. https://www.genrobotics.com/
- **Global:**
  - Alias Robotics (robot cybersecurity, RVD).
  - Veo Robotics' FreeMove 3D-vision safeguarding, PLd Cat 3; Symbotic bought the assets in 2024. https://ir.symbotic.com/news-releases/news-release-details/symbotic-acquires-veo-robotics-enhance-efficiency-and-safety
  - FORT Robotics (wireless e-stop, PLd Cat 3). https://www.fortrobotics.com/wireless-emergency-stop
  - Penn GRASP (RoboPAIR) and Google DeepMind (ASIMOV).
- **Strongest claim:** India has deployed industrial robot makers (Addverb, Ati) but no India-based robot *security-evaluation* player was found. This is a gap, not a sourced fact.

## 6. Threat model (our synthesis)
| Layer | Example attack | Evidence |
|---|---|---|
| Software/firmware | Remote code execution, unsigned updates | Ecovacs, UniPwn |
| Network/middleware | Unauthenticated ROS 2/DDS, open controller ports | CISA DDS advisory, ABB |
| Sensors | LiDAR, camera or GPS spoofing; adversarial patches | Cao 2019 |
| Model/LLM | Jailbreak, indirect prompt injection via signs, voice or documents | RoboPAIR, BadRobot |
| Supply chain | Hardcoded keys, telemetry to vendor cloud, third-party SDKs | UniPwn (telemetry claim UNVERIFIED) |
| Physical/human | Mode change, bypassed interlocks, commissioning | VW, Tesla, Goseong |

## 7. Defences & how to benchmark them (OUR PROPOSAL, not sourced)
**Mitigations:**
- A deterministic safety layer under the LLM: speed and force limits, geofences, a human-proximity stop (in the spirit of ISO/TS 15066).
- An action allow-list with a policy checker.
- Signed firmware; authenticated ROS 2 (SROS2).
- Cross-checking sensors against each other.
- Human confirmation for high-risk actions.
- Tamper logs (as the EU Machinery Regulation requires).

**Hackathon eval design:**
- A simulated kitchen/factory, e.g. SafeAgentBench-style tasks plus RoboPAIR-style jailbreaks, prompt injection, and spoofed perception.
- Run every attack with and without the safety layer.

**Metrics:**
- Attack success rate
- Safety-violation rate (collisions, forbidden zones, force over threshold)
- False-refusal rate on benign tasks
- Time to detect and time to safe stop (ms)
- Task success under defence
- Latency overhead. Cerebras' low-latency inference fits a real-time "LLM safety monitor".

## UNVERIFIED / uncertain
- Unitree H1 "flailing" video (May 2025, China). The video and "no serious injury" come from secondary outlets only. The tether/balance-loop cause is attributed to Unitree by blogs; no primary statement was found.
- Tesla Fremont robot injury 2023: not found. Only Giga Texas 2021 was verified.
- Flippy / Miso Robotics: no safety incident found. Don't claim one.
- Goseong: Yonhap/BBC say the robot "mistook the man for a box"; police later disputed that wording.
- Report that OpenAI will spend more than $20B on Cerebras: from The Information; Reuters says it could not verify it.
- Unitree G1 data sent to China servers: Help Net Security / arXiv, not independently checked.
- Cerebras robotics statements: only a DARPA real-time compute contract, from a search summary. No Cerebras robotics product.
- Not opened this session: ISO/TS 15066, ISO 13482, ANSI/RIA R15.06, IEC 62443, NIST robotics work, AgentSafe, IIT Delhi / IIIT-Delhi labs, CAIR-DRDO, Unbox Robotics.
