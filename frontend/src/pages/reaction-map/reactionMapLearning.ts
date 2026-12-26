type LearningNote = { analogy: string; chemistry: string; caution: string; url: string }

const openStax = (section: string) => `https://openstax.org/books/organic-chemistry/pages/${section}`

export const learningNotes: Record<string, LearningNote> = {
  sn2: { analogy: '뒤에서 우산을 밀면 우산살이 뒤집히듯, 친핵체는 이탈기의 반대편으로 들어옵니다.', chemistry: '결합 생성과 이탈이 한 단계에서 일어나고 반응 중심의 공간 배열이 반전됩니다.', caution: '배열이 반전되어도 CIP 우선순위가 바뀌면 R/S 문자는 그대로일 수 있습니다.', url: openStax('11-2-the-sn2-reaction') },
  sn1: { analogy: '빈 의자가 생긴 뒤 손님이 앉습니다. 이탈기가 먼저 떠나고 친핵체가 뒤따릅니다.', chemistry: '평면에 가까운 양이온 중간체의 양면에서 공격할 수 있습니다.', caution: '이온쌍·재배열 때문에 입체 비율을 1:1로 단정하지 않습니다. 아세탈은 옥소카베늄 경로로 따로 살핍니다.', url: openStax('11-4-the-sn1-reaction') },
  e2: { analogy: '한 번의 릴레이에서 염기가 H를 잡고, C–H 전자가 π 결합을 만들며, 이탈기가 떠납니다.', chemistry: '세 변화가 한 단계에서 일어나며 H와 이탈기의 반평면 배열이 유리합니다.', caution: '고리에서는 가능한 입체배치가 생성물을 제한합니다.', url: openStax('11-8-the-e2-reaction-and-the-deuterium-isotope-effect') },
  e1: { analogy: '먼저 자리를 비우고 나중에 정리합니다. 이탈기가 떠난 다음 이웃 H가 빠집니다.', chemistry: '양이온을 거치는 두 단계 제거이며 SN1과 경쟁할 수 있습니다.', caution: '양이온 재배열과 용매·온도 조건을 함께 봐야 합니다.', url: openStax('11-10-the-e1-and-e1cb-reactions') },
  alcohol_activation: { analogy: '잘 잡히지 않는 짐에 손잡이를 답니다. OH를 떠나기 좋은 OTs로 바꿉니다.', chemistry: '토실화는 산소에서 일어나므로 알코올 탄소의 배열은 유지됩니다.', caution: '반전은 뒤따르는 SN2 단계에서 일어날 수 있습니다.', url: openStax('17-6-reactions-of-alcohols') },
  electrophilic_addition: { analogy: '전자 많은 π 결합이 손님에게 먼저 손을 내밉니다.', chemistry: '친전자체가 결합한 뒤 남은 양전하 또는 가교 중간체에 친핵체가 들어옵니다.', caution: 'HBr, Br₂, 과산화물 조건의 경로와 위치·입체 선택성은 서로 다릅니다.', url: openStax('7-8-orientation-of-electrophilic-additions-markovnikovs-rule') },
  concerted_addition: { analogy: '한 면에서 도장을 찍듯 두 결합이 함께 형성됩니다.', chemistry: '과산 에폭시화의 한 단계 첨가는 알켄의 상대 입체배치를 보존합니다.', caution: '촉매 수소화도 syn 첨가지만 같은 협동 기전은 아닙니다.', url: openStax('8-7-oxidation-of-alkenes-epoxidation-and-hydroxylation') },
  eas: { analogy: '방향족 고리가 손님을 받느라 잠시 질서를 잃었다가 H⁺를 내보내 질서를 되찾습니다.', chemistry: '친전자체 첨가로 σ-복합체가 생기고 탈양성자화로 방향족성이 회복됩니다.', caution: '치환 위치는 치환기의 전자 효과와 σ-복합체 공명으로 판단합니다.', url: openStax('16-1-electrophilic-aromatic-substitution-reactions-bromination') },
  snar: { analogy: '먼저 빈틈에 끼어들고 기존 자리를 밀어냅니다.', chemistry: '강하게 활성화된 아릴 할라이드에서는 친핵체 첨가 뒤 이탈기가 빠질 수 있습니다.', caution: '모든 SNAr가 단계적이지 않으며 기질에 따라 협동 경로도 가능합니다.', url: openStax('16-6-nucleophilic-aromatic-substitution') },
  acyl_substitution: { analogy: '회전문에 새 손님이 들어오면 원래 손님이 나갑니다.', chemistry: '친핵체 첨가로 사면체 중간체가 생긴 뒤 이탈기가 빠져 C=O가 회복됩니다.', caution: '이탈기 능력과 카보닐에 대한 공명 전자 주개 효과를 함께 봅니다.', url: openStax('21-2-nucleophilic-acyl-substitution-reactions') },
  carbonyl_addition: { analogy: 'C=O의 탄소는 전자 많은 친핵체를 끌어당기는 자리입니다.', chemistry: '알데하이드·케톤에는 보통 떠날 기가 없어 친핵체가 붙은 생성물로 이어집니다.', caution: '물·알코올·아민의 첨가는 가역적일 수 있습니다.', url: openStax('19-4-nucleophilic-addition-reactions-of-aldehydes-and-ketones') },
  nitrile_addition: { analogy: '단단한 삼중 결합의 탄소에 먼저 들어갈 틈을 만듭니다.', chemistry: 'C≡N에 물이나 하이드라이드가 첨가되며 후속 단계에 따라 아마이드·아민 등이 됩니다.', caution: '나이트릴의 산 가수분해는 아마이드 단계를 더 거칩니다.', url: openStax('20-7-chemistry-of-nitriles') },
  amide_dehydration: { analogy: '물을 빼내어 C–N 결합을 더 팽팽한 삼중 결합으로 바꿉니다.', chemistry: '1차 아마이드의 산소를 활성화한 뒤 제거하여 나이트릴을 만듭니다.', caution: '시약별 중간체를 하나의 SMIRKS가 지정하지는 않습니다.', url: openStax('20-7-chemistry-of-nitriles') },
  organocuprate_coupling: { analogy: '구리가 탄소 조각을 운반해 새 C–C 결합을 만듭니다.', chemistry: '유기구리 시약과 알킬 할라이드의 결합 형성에는 1차 기질이 유리합니다.', caution: '자유 친핵체의 단순 SN2와 같은 과정으로 단정하지 않습니다.', url: openStax('10-7-organometallic-coupling-reactions') },
  enolate_chemistry: { analogy: '카보닐은 옆 탄소의 음전하를 나눠 맡는 보증인입니다.', chemistry: 'α-H가 빠져 생긴 엔올레이트는 C와 O 양쪽에서 반응할 수 있습니다.', caution: '염기·용매·온도에 따라 어느 자리에서 반응하는지 달라집니다.', url: openStax('22-1-keto-enol-tautomerism') },
  radical_chain: { analogy: '바통을 넘기는 릴레이처럼 라디칼이 전파 단계에서 이어집니다.', chemistry: '개시·전파·종결을 구분하고 낚싯바늘 화살표로 전자 한 개의 이동을 그립니다.', caution: 'NBS는 낮은 Br₂ 농도를 유지하는 역할을 합니다.', url: openStax('10-3-preparing-alkyl-halides-from-alkenes-allylic-bromination') },
  pericyclic: { analogy: '전자쌍들이 원을 따라 함께 자리를 바꾸는 강강술래입니다.', chemistry: 'Diels–Alder에서는 새 σ 결합 둘과 새 π 결합 하나가 한 단계에서 생깁니다.', caution: '한 단계 반응이어도 각 결합이 완전히 같은 속도로 변할 필요는 없습니다.', url: openStax('14-5-characteristics-of-the-diels-alder-reaction') },
  catalytic_cycle: { analogy: 'Pd는 두 탄소 조각을 받아 묶어 보내고 다시 출발하는 택배 허브입니다.', chemistry: 'Suzuki 커플링은 산화적 첨가, 금속 간 이동, 환원적 제거로 설명할 수 있습니다.', caution: '리간드와 염기에 따라 실제 중간체가 달라집니다.', url: openStax('10-7-organometallic-coupling-reactions') },
  rearrangement: { analogy: '이웃 기가 결합 전자쌍을 들고 옆자리로 이사합니다.', chemistry: '1,2-이동으로 탄소 골격이나 양전하 위치가 달라집니다.', caution: 'Pinacol, Beckmann, Baeyer–Villiger의 이동 조건은 서로 다릅니다.', url: 'https://www.organic-chemistry.org/namedreactions/pinacol-rearrangement.shtm' },
  redox_transfer: { analogy: '탄소의 산화 수준을 계단으로 보면 C–O가 늘 때 올라가고 C–H가 늘 때 내려갑니다.', chemistry: '생성물의 결합 변화를 통해 형식적 산화·환원을 비교합니다.', caution: '산화 수준만으로 하이드라이드·단일 전자 이동 등 실제 기전을 정할 수는 없습니다.', url: openStax('10-8-oxidation-and-reduction-in-organic-chemistry') },
  photochemical: { analogy: '빛은 분자를 들뜬 층으로 올려 열 반응과 다른 길을 열어 줍니다.', chemistry: '광자 흡수 뒤 들뜬 상태에서 결합 절단이나 고리첨가가 진행될 수 있습니다.', caution: '단일항·삼중항 상태에 따라 생성물과 입체 결과가 달라집니다.', url: 'https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Basic_Principles_of_Organic_Chemistry_%28Roberts_and_Caserio%29/28%3A_Photochemistry/28.03%3A_Organic_Photochemistry' },
}

export const categoryNotes: Record<string, { description: string; url: string }> = {
  Hydrolysis: { description: '물이 결합을 끊는 가위처럼 작용합니다. 산·염기 조건에 따라 실제 단계는 달라집니다.', url: openStax('21-6-chemistry-of-esters') },
  Oxidation: { description: '탄소의 산화 수준이 올라갑니다. C–H가 줄거나 C–O·C–N·C–할로젠 결합이 늘어납니다.', url: openStax('10-8-oxidation-and-reduction-in-organic-chemistry') },
  Reduction: { description: '탄소의 산화 수준이 내려갑니다. C–H가 늘거나 C–O·C–N·C–할로젠 결합이 줄어듭니다.', url: openStax('10-8-oxidation-and-reduction-in-organic-chemistry') },
  Substitution: { description: '선수 교체처럼 한 기가 나가고 다른 기가 같은 자리에 들어옵니다.', url: openStax('11-1-the-discovery-of-nucleophilic-substitution-reactions') },
  'Addition & elimination': { description: 'π 결합 지퍼를 열어 두 기를 더하거나, 두 기를 빼서 지퍼를 닫습니다.', url: openStax('6-4-an-example-of-a-polar-reaction-addition-of-hbr-to-ethylene') },
  'Condensation & rearrangement': { description: '축합은 작은 분자를 내보내며 결합하고, 재배열은 연결 순서를 바꿉니다.', url: openStax('23-1-carbonyl-condensations-the-aldol-reaction') },
}
