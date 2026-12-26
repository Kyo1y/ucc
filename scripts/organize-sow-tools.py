"""Move SOW database tools to match the server action folders.

Run from the repository root with `python3 scripts/organize-sow-tools.py`.
The migration is safe to rerun after it has completed.
"""

from pathlib import Path


root = Path(__file__).resolve().parent.parent
tools = root / "src/db/tools/sow"
groups = {
    "deliverables": (
        "addDeliverable",
        "deliverableImpact",
        "removeDeliverable",
        "reorderDeliverables",
        "updateDeliverable",
        "updateDeliverableStatus",
    ),
    "milestones": (
        "addMilestone",
        "milestoneImpact",
        "removeMilestone",
        "reorderMilestones",
        "updateMilestone",
    ),
    "signedSow": ("attachSignedSow",),
}

for group, names in groups.items():
    destination = tools / group
    destination.mkdir(exist_ok=True)
    for name in names:
        source = tools / f"{name}.ts"
        target = destination / source.name
        if source.exists() and target.exists():
            raise RuntimeError(f"Both old and new files exist for {name}")
        if source.exists():
            source.rename(target)
        if not target.exists():
            raise FileNotFoundError(target)

        content = target.read_text()
        content = content.replace('from "../../schema"', 'from "../../../schema"')
        content = content.replace('from "../types/', 'from "../../types/')
        if name == "removeDeliverable":
            content = content.replace('from "./milestoneImpact"', 'from "../milestones/milestoneImpact"')
        if content != target.read_text():
            target.write_text(content)

src = root / "src"
for path in src.rglob("*.ts"):
    content = path.read_text()
    updated = content
    for group, names in groups.items():
        for name in names:
            updated = updated.replace(f"@/db/tools/sow/{name}", f"@/db/tools/sow/{group}/{name}")
    if updated != content:
        path.write_text(updated)

for path in src.rglob("*.tsx"):
    content = path.read_text()
    updated = content
    for group, names in groups.items():
        for name in names:
            updated = updated.replace(f"@/db/tools/sow/{name}", f"@/db/tools/sow/{group}/{name}")
    if updated != content:
        path.write_text(updated)
