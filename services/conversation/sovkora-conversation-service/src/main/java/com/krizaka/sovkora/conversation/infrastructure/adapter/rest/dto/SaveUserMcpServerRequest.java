package com.krizaka.sovkora.conversation.infrastructure.adapter.rest.dto;

/**
 * Body of {@code POST /api/v1/mcp/servers/user}. It has no {@code userId}: the owner is always the
 * signed-in user, so a {@code userId} a client sends is ignored.
 *
 * @param id the server to edit, or {@code null} to create one
 * @param label the name shown to the user
 * @param url the public https endpoint
 * @param authToken the bearer token, or {@code null}/the mask to keep the stored one
 * @param enabled whether the server is used; {@code null} means enabled
 */
public record SaveUserMcpServerRequest(
    Integer id, String label, String url, String authToken, Boolean enabled) {}
