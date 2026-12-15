// Admin > Certificates > Character Certificate (POST /api/admin/certificates/issue)
import IssueCertificatePanel from "../../../components/admin/certificates/IssueCertificatePanel";

export default function CharacterCertificate() {
  return <IssueCertificatePanel title="Character Certificate" description="Issue a character certificate for a student." certificateType="character" />;
}
