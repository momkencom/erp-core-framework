import type { UIDocument } from "@momken/ui-contracts";
import { WorkspacePreview } from "@/components/workspace-preview";

const document: UIDocument = {
  id: "school_student_workspace",
  module: "school",
  key: "student_workspace",
  version: 1,
  locale: "ar-YE",
  title: { ar: "لوحة الطلاب", en: "Student workspace" },
  page: { route: "/workspace", layout: "dashboard" },
  permissions: ["school.student.read"],
  dataSources: {
    students: {
      model: "school.student",
      fields: ["id", "name", "status"],
      domain: {
        kind: "predicate",
        field: "status",
        operator: "eq",
        value: "ACTIVE",
      },
      pageSize: 50,
    },
  },
  actions: {
    open_student: {
      kind: "API_ACTION",
      permission: "school.student.read",
      label: { ar: "فتح الطالب", en: "Open student" },
      parameters: { student_id: "string" },
    },
  },
  nodes: [
    {
      kind: "component",
      id: "workspace_intro",
      component: "ui.card",
      componentVersion: 1,
      props: {
        title: "مساحة عمل المدرسة",
        description: "واجهة تجريبية مولدة من عقد UI موحد ومقيد بسجل مكونات موثوق.",
      },
      children: [
        {
          kind: "component",
          id: "workspace_note",
          component: "ui.text",
          componentVersion: 1,
          props: { value: "هذه البيانات توضيحية وليست سجلات طلاب حقيقية." },
        },
      ],
    },
    {
      kind: "component",
      id: "student_table",
      component: "ui.table",
      componentVersion: 1,
      props: { dataSource: "students", action: "open_student", compact: true },
    },
    {
      kind: "component",
      id: "open_student_button",
      component: "ui.button",
      componentVersion: 1,
      props: {
        action: "open_student",
        label: "اختبار إجراء مسجل",
        variant: "outline",
      },
    },
  ],
};

const students = [
  { id: "STU-1001", name: "أحمد محمد", status: "ACTIVE" },
  { id: "STU-1002", name: "سارة علي", status: "ACTIVE" },
  { id: "STU-1003", name: "خالد حسن", status: "ACTIVE" },
];

export default function WorkspacePage() {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <WorkspacePreview document={document} students={students} />
      </div>
    </main>
  );
}
