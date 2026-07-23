import React from "react";
import { Box, Typography, IconButton, Collapse, useTheme } from "@mui/material";
import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import { demoBrand } from "../../../config/demoBrand";

const LOGO_SRC = `${import.meta.env.BASE_URL}logo_clean.svg`;

interface SidebarHeaderProps {
  open: boolean;
  onClose: () => void;
}

const SidebarHeader: React.FC<SidebarHeaderProps> = ({ open, onClose }) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: open ? "space-between" : "center",
        padding: theme.spacing(0, 1),
        minHeight: 64,
        borderBottom: `1px solid ${theme.palette.divider}`,
      }}
    >
      {/* Logo/Brand */}
      <Collapse in={open} orientation="horizontal" timeout={200}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, pl: 1 }}>
          {/* Logo (placeholder genérico) */}
          <Box
            component="img"
            src={LOGO_SRC}
            alt={demoBrand.appName}
            sx={{
              height: 36,
              width: "auto",
              objectFit: "contain",
            }}
          />
          <Typography
            noWrap
            sx={{
              fontWeight: 600,
              fontSize: "0.85rem",
              color: "text.primary",
              lineHeight: 1.2,
            }}
          >
            {demoBrand.appName}
          </Typography>
        </Box>
      </Collapse>

      {/* Logo pequena quando sidebar fechada */}
      {!open && (
        <Box
          component="img"
          src={LOGO_SRC}
          alt={demoBrand.appName}
          sx={{
            height: 28,
            width: "auto",
            objectFit: "contain",
          }}
        />
      )}

      {/* Botão de fechar/abrir */}
      <IconButton
        onClick={onClose}
        aria-label={open ? "Recolher menu lateral" : "Expandir menu lateral"}
        sx={{
          transition: "all 0.2s ease",
          ml: open ? 0 : -5,
          "&:hover": {
            backgroundColor: "action.hover",
          },
        }}
      >
        {theme.direction === "rtl" ? (
          open ? (
            <ChevronRight />
          ) : (
            <ChevronLeft />
          )
        ) : open ? (
          <ChevronLeft />
        ) : (
          <ChevronRight />
        )}
      </IconButton>
    </Box>
  );
};

export default SidebarHeader;
