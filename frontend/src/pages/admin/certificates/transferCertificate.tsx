// Admin > Certificates > Transfer Certificate (POST /api/admin/certificates/issue)
import IssueCertificatePanel from "../../../components/admin/certificates/IssueCertificatePanel";

export default function TransferCertificate() {
  return <IssueCertificatePanel title="Transfer Certificate" description="Issue a transfer certificate for a leaving student." certificateType="transfer" />;
}
