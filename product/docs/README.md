# product/docs/README.md
<!-- (crtl + Shift + v) for preview -->

## Product documentation — quick overview

This single document contains short, user-facing bulletins about key CRM features and where to find more details. It will be expanded into full guides later.

- **Purpose**: Explain how the CRM works and provide links/sections for setup and usage.
- **Audience**: End users and administrators who need quick how-tos and overview information.
- **Contact**: Open an issue in the repository or message the maintainer for questions.

---

## Table of contents

- Overview
- Authentication
- Leads
- Contacts
- Tasks
- Quotations
- Next steps

---

## Overview

Short summary: The CRM manages customer records, leads, contacts, tasks, and quotations. The typical flow is:

1. Capture leads from manual entry or imports.
2. Qualify leads and convert to contacts/accounts.
3. Create tasks and quotations linked to contacts or accounts.
4. Track status, communications, and conversions in the CRM.

---

## Authentication

Short summary: How users authenticate with the CRM.

- Sign up / Sign in: Standard email/password flows with password reset.
- Single sign-on (SSO): Integrations available where configured (e.g., OAuth providers).
- Sessions & tokens: Use secure, short-lived sessions or JWT tokens depending on deployment.
- Security notes: Enforce strong passwords, enable 2FA where available.

---

## Leads

Short summary: Lead capture and lifecycle.

- Capture: Leads can be created manually, imported via CSV, or captured from integrations.
- Fields: Name, source, status, owner, contact info, notes.
- Lifecycle: New → Contacted → Qualified → Converted or Disqualified.
- Actions: Assign owners, set follow-ups, convert to contact/account.

---

## Contacts

Short summary: Manage individual people and relationships to companies.

- Contact records: Store personal details, communication logs, and related entities.
- Linking: Link contacts to accounts, leads, deals, and tasks.
- Merge rules: Deduplicate contacts by email/phone and merge carefully.
- Bulk operations: Import/export and bulk update supported.

---

## Tasks

Short summary: Create and manage tasks related to CRM records.

- Task attributes: Title, description, assignee, due date, priority, recurrence.
- Workflow: Open → In progress → Completed; notifications and reminders available.
- Assignment: Assign tasks to users or teams; add comments and attachments.
- Integrations: Calendar sync and notification integrations supported.

---

## Quotations

Short summary: Create and manage customer quotations/estimates.

- Creation: Build quotes with line items, taxes, discounts, and terms.
- Approval: Optional approval workflow before sending to customers.
- Delivery: Export to PDF, send via email, or attach to contact records.
- Templates: Use or create templates for common quote types.

---

## Next steps (how this will expand)

- Convert each section into a full page with screenshots, examples, and step-by-step instructions.
- Add a setup & deployment guide (configuration, environment variables, database, and migrations).
- Add developer docs for APIs and extension points.


---

_Last updated: initial consolidation of docs — more detail coming soon._
