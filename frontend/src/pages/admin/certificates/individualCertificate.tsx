// Admin > Certificates > Individual Certificate (POST /api/admin/certificates/issue)
import IssueCertificatePanel from "../../../components/admin/certificates/IssueCertificatePanel";

export default function IndividualCertificate() {
  return <IssueCertificatePanel title="Individual Certificate" description="Issue any certificate to a single student from one of your templates." />;
}
