import { useEffect, useState } from "react";
import styled from "styled-components";
import { Scale, ShieldAlert, X, FileText, Lock, BookOpen, Check, LogOut } from "lucide-react";
import { useApp } from "../state/useApp";
import { useT, type LangCode } from "../i18n";
import { bridge } from "../bridge";
import {
  CURRENT_LEGAL_VERSION,
  getLegalDocs,
  type LegalTabId,
} from "../legal/legalContent";
import { LiquidButton } from "./liquid";

const TABS: { id: LegalTabId; labelKey: string; icon: typeof Scale }[] = [
  { id: "disclaimer", labelKey: "legal.tabDisclaimer", icon: Scale },
  { id: "privacy", labelKey: "legal.tabPrivacy", icon: Lock },
  { id: "licenses", labelKey: "legal.tabLicenses", icon: BookOpen },
];

export function LegalModal({
  open,
  initialTab = "disclaimer",
  onClose,
}: {
  open: boolean;
  initialTab?: LegalTabId;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useApp((s) => s.settings.language) as LangCode;
  const [tab, setTab] = useState<LegalTabId>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const docs = getLegalDocs(lang);
  const doc = docs[tab] ?? docs.disclaimer;

  return (
    <Backdrop
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
      data-testid="legal-modal"
      onClick={onClose}
    >
      <ModalPanel onClick={(e) => e.stopPropagation()}>
        <ModalHead>
          <HeadLeft>
            <HeadIcon>
              <Scale size={18} />
            </HeadIcon>
            <div>
              <h2>{doc.title}</h2>
              <span>
                {t("legal.versionLabel", { version: doc.updated })}
              </span>
            </div>
          </HeadLeft>
          <CloseBtn type="button" onClick={onClose} aria-label={t("legal.close")}>
            <X size={16} />
          </CloseBtn>
        </ModalHead>

        <TabBar role="tablist">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <TabBtn
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                $active={active}
                onClick={() => setTab(item.id)}
              >
                <Icon size={13} />
                <span>{t(item.labelKey)}</span>
              </TabBtn>
            );
          })}
        </TabBar>

        <ScrollBody>
          <IntroBox>
            <FileText size={15} />
            <p>{doc.intro}</p>
          </IntroBox>

          {doc.sections.map((sec) => (
            <SectionCard key={sec.heading} $highlight={!!sec.highlight}>
              <h3>
                {sec.highlight && <ShieldAlert size={14} />}
                <span>{sec.heading}</span>
              </h3>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </SectionCard>
          ))}
        </ScrollBody>

        <ModalFoot>
          <FootNote>{t("legal.modalFoot")}</FootNote>
          <LiquidButton variant="primary" size="sm" onClick={onClose}>
            {t("legal.close")}
          </LiquidButton>
        </ModalFoot>
      </ModalPanel>
    </Backdrop>
  );
}

/**
 * Mandatory clickwrap consent gate for existing users upgrading to a version
 * whose legal terms have not yet been acknowledged.
 */
export function LegalConsentGate() {
  const t = useT();
  const saveSettings = useApp((s) => s.saveSettings);
  const [checked, setChecked] = useState(false);
  const [modalTab, setModalTab] = useState<LegalTabId | null>(null);
  const [saving, setSaving] = useState(false);

  const accept = async () => {
    if (!checked || saving) return;
    setSaving(true);
    try {
      await saveSettings({
        legalAcceptedVersion: CURRENT_LEGAL_VERSION,
        legalAcceptedAt: Date.now(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <GateWrap role="dialog" aria-modal="true" aria-label={t("legal.gateTitle")} data-testid="legal-consent-gate">
      <GateCard>
        <GateBadge>
          <Scale size={14} />
          <span>{t("legal.gateTag")}</span>
        </GateBadge>
        <h1>{t("legal.gateTitle")}</h1>
        <p className="sub">{t("legal.gateSub", { version: CURRENT_LEGAL_VERSION })}</p>

        <RiskList>
          <li>
            <strong>{t("legal.summaryAsIsLead")}</strong> {t("legal.summaryAsIs")}
          </li>
          <li>
            <strong>{t("legal.summaryAntiCheatLead")}</strong> {t("legal.summaryAntiCheat")}
          </li>
          <li>
            <strong>{t("legal.summaryCopyrightLead")}</strong> {t("legal.summaryCopyright")}
          </li>
          <li>
            <strong>{t("legal.summarySafetyLead")}</strong> {t("legal.summarySafety")}
          </li>
        </RiskList>

        <DocLinks>
          <LinkChip type="button" onClick={() => setModalTab("disclaimer")}>
            <Scale size={13} /> {t("legal.readFullDisclaimer")}
          </LinkChip>
          <LinkChip type="button" onClick={() => setModalTab("privacy")}>
            <Lock size={13} /> {t("legal.tabPrivacy")}
          </LinkChip>
          <LinkChip type="button" onClick={() => setModalTab("licenses")}>
            <BookOpen size={13} /> {t("legal.tabLicenses")}
          </LinkChip>
        </DocLinks>

        <ConsentCheck>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            data-testid="legal-gate-checkbox"
          />
          <span>{t("legal.consentCheckbox")}</span>
        </ConsentCheck>

        <GateActions>
          <LiquidButton
            variant="cream"
            size="md"
            onClick={() => void bridge.quitApp?.()}
            data-testid="legal-gate-decline"
          >
            <LogOut size={14} /> {t("legal.declineAndExit")}
          </LiquidButton>
          <LiquidButton
            variant="primary"
            size="md"
            disabled={!checked || saving}
            onClick={() => void accept()}
            data-testid="legal-gate-accept"
          >
            <Check size={15} /> {t("legal.agreeAndContinue")}
          </LiquidButton>
        </GateActions>
      </GateCard>

      <LegalModal
        open={modalTab !== null}
        initialTab={modalTab ?? "disclaimer"}
        onClose={() => setModalTab(null)}
      />
    </GateWrap>
  );
}

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(6, 7, 10, 0.84);
  backdrop-filter: blur(6px);
`;

const ModalPanel = styled.div`
  width: min(780px, 94vw);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: #14161b;
  color: ${({ theme }) => theme.text};
  border: 2px solid #000000;
  box-shadow: 8px 8px 0 #d8ff00;
  overflow: hidden;
  animation: pop-in 0.2s cubic-bezier(0.22, 1, 0.36, 1);
`;

const ModalHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  background: #1b1e25;
  border-bottom: 2px solid #000000;
`;

const HeadLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 850;
    color: ${({ theme }) => theme.text};
  }
  span {
    font-size: 11px;
    color: ${({ theme }) => theme.textDim};
    font-family: ${({ theme }) => theme.fontMono};
  }
`;

const HeadIcon = styled.div`
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: #d8ff00;
  color: #101114;
  border: 2px solid #000000;
`;

const CloseBtn = styled.button`
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  border: 1.5px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.05);
  color: ${({ theme }) => theme.textSoft};
  &:hover {
    background: rgba(255, 255, 255, 0.14);
    color: #ffffff;
  }
`;

const TabBar = styled.div`
  display: flex;
  gap: 8px;
  padding: 10px 20px;
  background: #0f1115;
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
  flex-wrap: wrap;
`;

const TabBtn = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1.5px solid ${({ $active }) => ($active ? "#000000" : "rgba(255, 255, 255, 0.12)")};
  background: ${({ $active }) => ($active ? "#d8ff00" : "rgba(255, 255, 255, 0.04)")};
  color: ${({ $active, theme }) => ($active ? "#101114" : theme.textSoft)};
  font-size: 12px;
  font-weight: 750;
  &:hover {
    color: ${({ $active }) => ($active ? "#101114" : "#ffffff")};
  }
`;

const ScrollBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const IntroBox = styled.div`
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(216, 255, 0, 0.08);
  border: 1px solid rgba(216, 255, 0, 0.28);
  color: ${({ theme }) => theme.text};
  font-size: 12.5px;
  line-height: 1.65;
  svg {
    flex-shrink: 0;
    margin-top: 2px;
    color: ${({ theme }) => theme.accent};
  }
  p {
    margin: 0;
  }
`;

const SectionCard = styled.section<{ $highlight: boolean }>`
  padding: 13px 15px;
  border-radius: 12px;
  background: ${({ $highlight }) => ($highlight ? "rgba(255, 90, 31, 0.08)" : "rgba(255, 255, 255, 0.03)")};
  border: 1px solid ${({ $highlight }) => ($highlight ? "rgba(255, 90, 31, 0.34)" : "rgba(255, 255, 255, 0.08)")};
  h3 {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 0 0 8px;
    font-size: 13.5px;
    font-weight: 800;
    color: ${({ $highlight, theme }) => ($highlight ? "#ff8b5e" : theme.accent)};
  }
  p {
    margin: 0 0 7px;
    font-size: 12.5px;
    line-height: 1.65;
    color: ${({ $highlight, theme }) => ($highlight ? theme.text : theme.textSoft)};
    font-weight: ${({ $highlight }) => ($highlight ? 550 : 400)};
    &:last-child {
      margin-bottom: 0;
    }
  }
`;

const ModalFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  background: #101216;
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  flex-wrap: wrap;
`;

const FootNote = styled.span`
  font-size: 11.5px;
  color: ${({ theme }) => theme.textDim};
`;

const GateWrap = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(8, 9, 12, 0.92);
  backdrop-filter: blur(8px);
`;

const GateCard = styled.div`
  width: min(620px, 94vw);
  max-height: 90vh;
  overflow-y: auto;
  padding: 28px 30px;
  border-radius: 20px;
  background: #f4f1e8;
  color: #101114;
  border: 2.5px solid #000000;
  box-shadow: 8px 8px 0 #d8ff00;
  h1 {
    margin: 12px 0 6px;
    font-size: 22px;
    font-weight: 900;
    color: #101114;
  }
  .sub {
    margin: 0 0 14px;
    font-size: 13px;
    line-height: 1.6;
    color: #4a4740;
  }
`;

const GateBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 8px;
  background: #101114;
  color: #d8ff00;
  font-size: 11px;
  font-weight: 850;
  letter-spacing: 0.05em;
  text-transform: uppercase;
`;

const RiskList = styled.ul`
  margin: 0 0 14px;
  padding: 14px 16px 14px 30px;
  border-radius: 14px;
  background: #ffffff;
  border: 2px solid #000000;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.5px;
  line-height: 1.55;
  color: #1a1b1f;
  font-weight: 500;
  strong {
    color: #b42318;
    font-weight: 900;
  }
`;

const DocLinks = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
`;

const LinkChip = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1.5px solid #000000;
  background: #ffffff;
  color: #101114;
  font-size: 11.5px;
  font-weight: 800;
  box-shadow: 2px 2px 0 #000000;
  &:hover {
    background: #d8ff00;
  }
`;

const ConsentCheck = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fff6d6;
  border: 2px solid #000000;
  font-size: 12.5px;
  line-height: 1.55;
  font-weight: 700;
  color: #101114;
  cursor: pointer;
  input {
    margin-top: 3px;
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    accent-color: #101114;
  }
`;

const GateActions = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 16px;
`;
