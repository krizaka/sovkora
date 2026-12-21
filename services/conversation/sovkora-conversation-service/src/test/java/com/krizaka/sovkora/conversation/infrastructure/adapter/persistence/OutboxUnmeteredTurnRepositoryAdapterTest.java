package com.krizaka.sovkora.conversation.infrastructure.adapter.persistence;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.krizaka.billing.domain.model.BillableCapability;
import com.krizaka.billing.domain.model.UnmeteredTurn;
import com.krizaka.sovkora.persistence.api.domain.model.OutboxMessage;
import com.krizaka.sovkora.persistence.api.domain.ports.inbound.OutboxStore;
import com.krizaka.test.events.EventContractTest;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class OutboxUnmeteredTurnRepositoryAdapterTest extends EventContractTest {

  private final OutboxStore outbox = mock(OutboxStore.class);
  private final UnmeteredTurn turn =
      new UnmeteredTurn(
          "actor",
          BillableCapability.CHAT,
          "conv-64",
          "billing unreachable: RestClientException",
          Instant.parse("2026-09-15T12:00:00Z"));

  @Test
  void theTurnIsAppendedToTheOutboxOnTheEventsExchange() {
    new OutboxUnmeteredTurnRepositoryAdapter(outbox).record(turn);

    ArgumentCaptor<OutboxMessage> appended = ArgumentCaptor.forClass(OutboxMessage.class);
    verify(outbox).append(appended.capture());
    assertEquals("orazaka.events", appended.getValue().exchange());
    assertEquals(UnmeteredTurn.ROUTING_KEY, appended.getValue().routingKey());
    assertEquals("conv-64", appended.getValue().aggregateId());
    assertSame(turn, appended.getValue().payload());
  }

  @Test
  void aTurnTheOutboxCannotHoldIsNotReportedAsRecorded() {
    doThrow(new IllegalStateException("database unavailable")).when(outbox).append(any());

    var adapter = new OutboxUnmeteredTurnRepositoryAdapter(outbox);

    assertThrows(IllegalStateException.class, () -> adapter.record(turn));
  }

  @Test
  void theAppendedPayloadConformsToBillingsSchema() {
    new OutboxUnmeteredTurnRepositoryAdapter(outbox).record(turn);

    ArgumentCaptor<OutboxMessage> appended = ArgumentCaptor.forClass(OutboxMessage.class);
    verify(outbox).append(appended.capture());
    assertConforms(UnmeteredTurn.ROUTING_KEY, 1, appended.getValue().payload());
  }
}
