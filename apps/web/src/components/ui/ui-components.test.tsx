import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inbox } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { ConnectionIndicator } from "./ConnectionIndicator";
import { DataTable, type DataTableColumn } from "./DataTable";
import { Drawer } from "./Drawer";
import { EmptyState } from "./EmptyState";
import { Input } from "./Input";
import { Select } from "./Select";
import { Switch } from "./Switch";
import { Textarea } from "./Textarea";
import { ToastProvider, useToast } from "./Toast";

interface DemoRow {
  id: string;
  name: string;
}

const DEMO_COLUMNS: ReadonlyArray<DataTableColumn<DemoRow>> = [
  { id: "id", header: "ID", cell: (row) => row.id },
  { id: "name", header: "Name", cell: (row) => row.name },
];

function ToastLifecycleHarness() {
  const { toast } = useToast();
  return (
    <div>
      <button
        type="button"
        onClick={() => toast({ variant: "success", title: "Saved", durationMs: 1000 })}
      >
        Fire Success
      </button>
      <button type="button" onClick={() => toast({ variant: "error", title: "Permanent failure" })}>
        Fire Error
      </button>
      <button
        type="button"
        onClick={() => {
          for (let i = 1; i <= 7; i += 1) {
            toast({ variant: "info", title: `Notice ${i}`, durationMs: 0 });
          }
        }}
      >
        Fire Seven
      </button>
    </div>
  );
}

describe("Owned UI component library (AC-4, AC-6)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sets aria-busy and prevents clicks when Button is loading or disabled (covers: AC-4, AC-6)", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <Button loading onClick={onClick}>
        Submitting
      </Button>,
    );

    const loadingButton = screen.getByRole("button", { name: "Submitting" });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");
    await user.click(loadingButton);
    expect(onClick).not.toHaveBeenCalled();

    rerender(
      <Button disabled onClick={onClick}>
        Submit
      </Button>,
    );
    const disabledButton = screen.getByRole("button", { name: "Submit" });
    expect(disabledButton).toBeDisabled();
    await user.click(disabledButton);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("links labels, hints, and error messages via aria-describedby on Input and Textarea (covers: AC-4, AC-6)", () => {
    render(
      <div>
        <Input label="Subject slug" hint="Use kebab-case" />
        <Input label="Recipient email" error="Invalid email format" />
        <Textarea label="Payload body" error="Message body is required" />
      </div>,
    );

    const slugInput = screen.getByLabelText("Subject slug");
    expect(slugInput).toHaveAccessibleDescription("Use kebab-case");
    expect(slugInput).not.toHaveAttribute("aria-invalid");

    const emailInput = screen.getByLabelText("Recipient email");
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAccessibleDescription("Invalid email format");

    const bodyTextarea = screen.getByLabelText("Payload body");
    expect(bodyTextarea).toHaveAttribute("aria-invalid", "true");
    expect(bodyTextarea).toHaveAccessibleDescription("Message body is required");
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("toggles Radix Switch via pointer and keyboard and respects disabled state (covers: AC-4, AC-6)", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    const { rerender } = render(
      <Switch
        label="Quiet hours"
        description="Hold non-urgent alerts overnight"
        defaultChecked={false}
        onCheckedChange={onCheckedChange}
      />,
    );

    const toggle = screen.getByRole("switch", { name: "Quiet hours" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveAccessibleDescription("Hold non-urgent alerts overnight");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    toggle.focus();
    await user.keyboard(" ");
    expect(toggle).toHaveAttribute("aria-checked", "false");

    rerender(<Switch label="Quiet hours" disabled defaultChecked={false} />);
    expect(screen.getByRole("switch", { name: "Quiet hours" })).toBeDisabled();
  });

  it("renders Radix Select options and reports selection changes and validation errors (covers: AC-4, AC-6)", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    render(
      <Select
        label="Channel"
        placeholder="Pick channel"
        error="Channel is required"
        onValueChange={onValueChange}
        options={[
          { value: "email", label: "Email" },
          { value: "sms", label: "SMS" },
        ]}
      />,
    );

    const trigger = screen.getByRole("combobox", { name: "Channel" });
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAccessibleDescription("Channel is required");

    await user.click(trigger);
    await user.click(screen.getByRole("option", { name: "SMS" }));
    expect(onValueChange).toHaveBeenCalledWith("sms");
  });

  it("renders DataTable populated rows, loading skeletons, and empty state slot (covers: AC-4)", () => {
    const { rerender, container } = render(
      <DataTable
        caption="Delivery items"
        columns={DEMO_COLUMNS}
        data={[{ id: "row-1", name: "Welcome email" }]}
        getRowKey={(row) => row.id}
        emptyState={<EmptyState icon={Inbox} title="No rows" description="Nothing here yet." />}
      />,
    );

    expect(screen.getByText("Welcome email")).toBeInTheDocument();
    expect(screen.getByText("Delivery items")).toBeInTheDocument();

    rerender(
      <DataTable
        columns={DEMO_COLUMNS}
        data={[]}
        getRowKey={(row) => row.id}
        isLoading
        skeletonRows={3}
      />,
    );
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3);

    rerender(
      <DataTable
        columns={DEMO_COLUMNS}
        data={[]}
        getRowKey={(row) => row.id}
        emptyState={<EmptyState icon={Inbox} title="No rows" description="Nothing here yet." />}
      />,
    );
    expect(screen.getByText("No rows")).toBeInTheDocument();
  });

  it("opens left and right Drawers and dismisses them with Escape (covers: AC-4, AC-6)", async () => {
    const user = userEvent.setup();

    render(
      <div>
        <Drawer
          side="left"
          title="Navigation panel"
          description="Slide over menu"
          trigger={<Button>Open left</Button>}
        >
          <p>Left content</p>
        </Drawer>
        <Drawer side="right" title="Inspector panel" trigger={<Button>Open right</Button>}>
          <p>Right content</p>
        </Drawer>
      </div>,
    );

    await user.click(screen.getByRole("button", { name: "Open left" }));
    expect(screen.getByRole("dialog", { name: "Navigation panel" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Navigation panel" })).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Open right" }));
    expect(screen.getByRole("dialog", { name: "Inspector panel" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Inspector panel" })).not.toBeInTheDocument();
    });
  });

  it("exposes appropriate ARIA roles for Alert variants and ConnectionIndicator states (covers: AC-4, AC-6)", () => {
    render(
      <div>
        <Alert variant="info" title="Info banner" />
        <Alert variant="error" title="Error banner" />
        <ConnectionIndicator state="live" />
        <ConnectionIndicator state="connecting" />
        <ConnectionIndicator state="offline" />
      </div>,
    );

    expect(screen.getByText("Info banner").closest("[role='status']")).not.toBeNull();
    expect(screen.getByText("Error banner").closest("[role='alert']")).not.toBeNull();
    expect(screen.getByText("Live stream")).toBeInTheDocument();
    expect(screen.getByText("Connecting")).toBeInTheDocument();
    expect(screen.getByText("Offline")).toBeInTheDocument();
  });

  it("auto-dismisses non-error toasts, keeps error toasts persistent, and caps visible toasts at 5 (covers: AC-4, AC-6)", () => {
    vi.useFakeTimers();

    const { container } = render(
      <ToastProvider>
        <ToastLifecycleHarness />
      </ToastProvider>,
    );

    act(() => {
      screen.getByRole("button", { name: "Fire Success" }).click();
      screen.getByRole("button", { name: "Fire Error" }).click();
    });

    expect(container.querySelector("[aria-live] [aria-live]")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(screen.getByRole("alert")).toHaveTextContent("Permanent failure");

    act(() => {
      vi.advanceTimersByTime(1100);
    });

    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Permanent failure");

    act(() => {
      screen.getByRole("button", { name: "Dismiss Permanent failure" }).click();
    });
    expect(screen.queryByText("Permanent failure")).not.toBeInTheDocument();

    act(() => {
      screen.getByRole("button", { name: "Fire Seven" }).click();
    });
    expect(screen.getAllByRole("status")).toHaveLength(5);
    expect(screen.queryByText("Notice 1")).not.toBeInTheDocument();
    expect(screen.getByText("Notice 7")).toBeInTheDocument();
  });
});
