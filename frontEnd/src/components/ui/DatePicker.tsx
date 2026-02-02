"use client";

import React, { forwardRef } from "react";
import DatePicker, { registerLocale } from "react-datepicker";
import { ptBR } from "date-fns/locale";
import { Calendar } from "lucide-react";
import "react-datepicker/dist/react-datepicker.css";

// Registrar locale português
registerLocale("pt-BR", ptBR);

interface CustomDatePickerProps {
  selected: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  minDate?: Date | null;
  maxDate?: Date | null;
  disabled?: boolean;
}

// Input customizado para manter o estilo
const CustomInput = forwardRef<HTMLInputElement, { value?: string; onClick?: () => void; placeholder?: string }>(
  ({ value, onClick, placeholder }, ref) => (
    <div className="relative w-full">
      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 pointer-events-none z-10" />
      <input
        ref={ref}
        type="text"
        value={value}
        onClick={onClick}
        placeholder={placeholder}
        readOnly
        className="w-full h-12 pl-11 pr-4 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 text-center leading-normal cursor-pointer hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ed7424] focus:border-[#ed7424] transition-all duration-200"
      />
    </div>
  )
);

CustomInput.displayName = "CustomInput";

export default function CustomDatePicker({
  selected,
  onChange,
  placeholder = "dd/mm/aaaa",
  minDate,
  maxDate,
  disabled = false,
}: CustomDatePickerProps) {
  return (
    <DatePicker
      selected={selected}
      onChange={onChange}
      dateFormat="dd/MM/yyyy"
      placeholderText={placeholder}
      locale="pt-BR"
      minDate={minDate || undefined}
      maxDate={maxDate || undefined}
      disabled={disabled}
      customInput={<CustomInput placeholder={placeholder} />}
      popperClassName="datepicker-popper"
      calendarClassName="custom-calendar"
      showPopperArrow={false}
      popperPlacement="bottom-start"
    />
  );
}
