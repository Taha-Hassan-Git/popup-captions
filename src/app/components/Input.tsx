import { HTMLInputTypeAttribute } from "react";

interface InputProps {
  name: string;
  type: HTMLInputTypeAttribute;
  label: string;
  value: string | null;
  placeholder?: string;
  readOnly?: boolean;
  handleChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}
export function Input(props: InputProps) {
  return (
    <div>
      <label htmlFor={props.name}>{props.label}</label>
      <input
        placeholder={props.placeholder || undefined}
        name={props.name}
        id={props.name}
        type={props.type}
        value={props.value || ""}
        readOnly={props.readOnly}
        onChange={props.handleChange}
        className="w-full p-2.5 text-base border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 read-only:bg-gray-100 read-only:text-gray-600"
      />
    </div>
  );
}
