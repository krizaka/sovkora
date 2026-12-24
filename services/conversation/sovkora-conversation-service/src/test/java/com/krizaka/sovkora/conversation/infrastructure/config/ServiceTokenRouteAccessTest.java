package com.krizaka.sovkora.conversation.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.junit.jupiter.web.SpringJUnitWebConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.web.context.WebApplicationContext;

/**
 * A machine token (roles {@code SERVICE}) is refused with 403 on every user route of the service,
 * one route per controller family, and a person's session still gets through
 * (krizaka-internal#7546: the matcher list ended without a rule, so an unlisted route was open to
 * any authenticated caller).
 */
@SpringJUnitWebConfig(SecurityChainFixture.class)
class ServiceTokenRouteAccessTest {

  /** One route per controller family of {@code /api/v1}, listed in the matcher list or not. */
  private static final List<String> USER_ROUTES =
      List.of(
          "/api/v1/chat/sessions",
          "/api/v1/agent/sessions",
          "/api/v1/pipeline/derivations",
          "/api/v1/intent/classify",
          "/api/v1/code/run",
          "/api/v1/checks/report",
          "/api/v1/media/upload",
          "/api/v1/mcp/servers/user",
          "/api/v1/document-reads/imports",
          "/api/v1/models/providers",
          "/api/v1/status/graph",
          "/api/v1/features",
          "/api/v1/assets/job/file.png",
          "/api/v1/voice/turns",
          "/api/v1/credentials/openai",
          "/api/v1/api-keys/1",
          "/api/v1/jobs/1/approve",
          "/api/v1/embeddings",
          "/api/v1/law/articles/search");

  @Autowired private WebApplicationContext context;

  private static RequestPostProcessor bearer(String token) {
    return request -> {
      request.addHeader("Authorization", "Bearer " + token);
      return request;
    };
  }

  private static MockHttpServletRequestBuilder anyMethod(String route) {
    return post(route).contentType("application/json").content("{}");
  }

  @Test
  @DisplayName("a machine token is refused with 403 on a user route of each controller family")
  void everyUserRouteRefusesServiceToken() throws Exception {
    MockMvc mvc = SecurityChainFixture.securedMvc(context);
    for (String route : USER_ROUTES) {
      mvc.perform(anyMethod(route)).andExpect(status().isUnauthorized());
      mvc.perform(anyMethod(route).with(bearer(SecurityChainFixture.SERVICE_TOKEN)))
          .andExpect(status().isForbidden());
      mvc.perform(get(route).with(bearer(SecurityChainFixture.SERVICE_TOKEN)))
          .andExpect(status().isForbidden());
    }
  }

  @Test
  @DisplayName("a person's session still passes the security chain on the same routes")
  void userRoutesStillOpenToUsers() throws Exception {
    MockMvc mvc = SecurityChainFixture.securedMvc(context);
    for (String route : USER_ROUTES) {
      int status =
          mvc.perform(anyMethod(route).with(bearer(SecurityChainFixture.TOKEN)))
              .andReturn()
              .getResponse()
              .getStatus();
      // The fixture mounts no controller, so a request that passed security ends in 404/405.
      assertThat(status).as(route).isNotIn(401, 403);
    }
  }
}
