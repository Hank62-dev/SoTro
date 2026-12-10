"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";

type Props = Omit<React.ComponentProps<typeof InputGroupInput>, "type">;

/**
 * Ô mật khẩu có nút hiện/ẩn luôn hiển thị.
 * Không dùng nút "con mắt" có sẵn của Edge: nó tự biến mất sau lần bấm đầu / khi rời ô (đã ẩn trong globals.css).
 */
export function PasswordInput({ className, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <InputGroup className="h-12">
      <InputGroupInput {...props} type={visible ? "text" : "password"} className={className ?? "text-base"} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          size="icon-sm"
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          aria-pressed={visible}
          // Giữ focus ở ô nhập để bàn phím điện thoại không bị đóng khi bấm nút
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
